import { afterEach, expect, spyOn, test } from "bun:test";

import { undo, redo } from "@codemirror/commands";
import {
  ensureSyntaxTree,
  ParseContext,
  syntaxTree,
  syntaxTreeAvailable,
} from "@codemirror/language";
import { NodeProp, Tree } from "@lezer/common";

import {
  asyncMarkdownSession,
  setMarkdownWorkerFactory,
  setMarkdownWorkPolicy,
  type MarkdownWorker,
} from "./async-markdown";
import {
  BACKGROUND_ENTER_UNITS,
  BACKGROUND_EXIT_UNITS,
  largeDocumentParsing,
  needsBackgroundParsing,
} from "./background-parsing";
import { BomAwareParser } from "./bom-aware-parser";
import { editorFaultSession } from "./editor-fault";
import { longLineProtection } from "./long-line-protection";
import { documentMarkdownParser } from "./markdown-grammar";
import {
  encodeMarkdownTree,
  decodeMarkdownTree,
  type MarkdownParseRequest,
  type MarkdownParseResponse,
} from "./markdown-tree-wire";
import { createRawEditorState, rawText } from "./raw-buffer";

class ControlledWorker implements MarkdownWorker {
  onmessage: MarkdownWorker["onmessage"] = null;
  onerror: MarkdownWorker["onerror"] = null;
  onmessageerror: MarkdownWorker["onmessageerror"] = null;
  requests: MarkdownParseRequest[] = [];
  terminated = false;
  postMessage(request: MarkdownParseRequest) {
    this.requests.push(request);
  }
  terminate() {
    this.terminated = true;
  }
  complete(index = this.requests.length - 1) {
    const request = this.requests[index];
    if (!request) throw new Error("Missing request");
    this.onmessage?.(
      new MessageEvent<MarkdownParseResponse>("message", {
        data: {
          config: request.config,
          requestId: request.requestId,
          tree: encodeMarkdownTree(
            new BomAwareParser(documentMarkdownParser).parse(request.text)
          ),
        },
      })
    );
  }
}
afterEach(() => {
  setMarkdownWorkerFactory(undefined);
  setMarkdownWorkPolicy("wait");
});

test("grammar mismatch in reply or nested wire faults before accepting an old numeric tree", () => {
  for (const mode of [
    "reply-missing",
    "reply-old",
    "tree-old",
    "nested-old",
    "reply-previous",
    "nested-previous",
  ] as const) {
    const worker = new ControlledWorker();
    setMarkdownWorkerFactory(() => worker);
    const state = createRawEditorState(dense);
    const session = state.field(asyncMarkdownSession);
    session.activate();
    const request = worker.requests[0];
    const tree = encodeMarkdownTree(
      new BomAwareParser(documentMarkdownParser).parse("~~x~~")
    );
    const data = { config: request.config, requestId: request.requestId, tree };
    if (mode === "reply-missing") Object.assign(data, { config: undefined });
    if (mode === "reply-old")
      Object.assign(data, { config: "commonmark-core-1" });
    if (mode === "reply-previous")
      Object.assign(data, {
        config: "commonmark-gfm-strike-task-projection-2",
      });
    if (mode === "tree-old")
      Object.assign(tree, { config: "commonmark-core-1" });
    if (mode === "nested-old" || mode === "nested-previous") {
      // A valid current envelope cannot authorize old child ids.
      const child = tree.children.find((c) => !("buffer" in c));
      expect(child).toBeDefined();
      Object.assign(child!, {
        config:
          mode === "nested-old"
            ? "commonmark-core-1"
            : "commonmark-gfm-strike-task-projection-2",
      });
    }
    worker.onmessage?.(new MessageEvent("message", { data }));
    expect(state.field(editorFaultSession).fault).toBe("parser");
    expect(worker.terminated).toBe(true);
    expect(session.snapshot().treeAccountedBytes).toBe(0);
    session.destroy();
  }
});
const dense = "**bold** [link](x) &amp; ".repeat(9000);

test("first mount ignores a discarded long transaction on a short document", async () => {
  const worker = new ControlledWorker();
  setMarkdownWorkerFactory(() => worker);
  const state = createRawEditorState("# short");
  const session = state.field(asyncMarkdownSession);
  const discarded = state.update({
    changes: { from: 0, to: state.doc.length, insert: "z".repeat(12000) },
  }).state;
  expect(needsBackgroundParsing(discarded)).toBe(true);
  session.mountView(state);
  try {
    await Promise.resolve();
    expect(worker.requests).toHaveLength(0);
    expect(session.snapshot().textReferenceCount).toBe(0);
    expect(syntaxTree(state).topNode.firstChild?.name).toBe("ATXHeading1");
    session.acceptViewChange(discarded);
    await Promise.resolve();
    expect(worker.requests).toHaveLength(1);
    expect(worker.requests[0].text).toBe(discarded.doc.toString());
  } finally {
    session.destroy();
  }
});

for (const replacement of ["# short", "X".repeat(12000)]) {
  test(`undelivered ${replacement.length}-unit replacement cannot wake a retiring view`, async () => {
    const workers: ControlledWorker[] = [];
    setMarkdownWorkerFactory(() => {
      const worker = new ControlledWorker();
      workers.push(worker);
      return worker;
    });
    const old = createRawEditorState("# Title\n\n" + "a".repeat(12000));
    const session = old.field(asyncMarkdownSession);
    session.mountView(old);
    try {
      const waiting = session.parseRequest(old.doc).until;
      expect(waiting).toBeDefined();
      let wakes = 0;
      void waiting!.then(() => wakes++);
      const next = old.update({
        changes: { from: 0, to: old.doc.length, insert: replacement },
      }).state;
      await Promise.resolve();
      session.destroy();
      session.mountView(next);
      await Promise.resolve();
      expect(wakes).toBe(0);
      expect(workers[0].terminated).toBe(true);
      // A late parser pass over the old state must not displace the new one.
      ensureSyntaxTree(old, old.doc.length, 100);
      expect(syntaxTreeAvailable(old)).toBe(false);
      await Promise.resolve();
      if (needsBackgroundParsing(next)) {
        expect(workers).toHaveLength(2);
        expect(workers[1].requests[0].text).toBe(replacement);
        workers[1].complete();
        expect(
          ensureSyntaxTree(next, next.doc.length, 100)?.topNode.firstChild?.name
        ).toBe("Paragraph");
        expect(workers[1].requests).toHaveLength(1);
      } else {
        expect(workers).toHaveLength(1);
        expect(syntaxTree(next).topNode.firstChild?.name).toBe("ATXHeading1");
      }
      expect(next.field(rawText)).toBe(replacement);
      expect(next.field(editorFaultSession).fault).toBeNull();
    } finally {
      session.destroy();
    }
  });
}

test("only delivered edits replace a live view's background request", async () => {
  const worker = new ControlledWorker();
  setMarkdownWorkerFactory(() => worker);
  const state = createRawEditorState("# Title\n\n" + "a".repeat(12000));
  const session = state.field(asyncMarkdownSession);
  session.mountView(state);
  try {
    const accepted = state.update({ changes: { from: 0, insert: "#" } }).state;
    session.acceptViewChange(accepted);
    const discarded = accepted.update({
      changes: { from: 0, insert: "X" },
    }).state;
    const short = accepted.update({
      changes: { from: 0, to: accepted.doc.length, insert: "short" },
    }).state;
    await Promise.resolve();
    expect(worker.terminated).toBe(false);
    worker.complete();
    expect(worker.requests).toHaveLength(2);
    expect(worker.requests[1].text).toBe(accepted.doc.toString());
    worker.complete();
    ensureSyntaxTree(discarded, discarded.doc.length, 100);
    expect(syntaxTreeAvailable(discarded)).toBe(false);
    expect(
      ensureSyntaxTree(accepted, accepted.doc.length, 100)?.topNode.firstChild
        ?.name
    ).toBe("ATXHeading2");
    expect(session.snapshot().staleDiscarded).toBe(1);
    session.acceptViewChange(short);
    expect(worker.terminated).toBe(true);
    expect(session.snapshot().textReferenceCount).toBe(0);
  } finally {
    session.destroy();
  }
});

test("remount before a view update leaves only the live parser waiting for its worker", async () => {
  const workers: ControlledWorker[] = [];
  setMarkdownWorkerFactory(() => {
    const worker = new ControlledWorker();
    workers.push(worker);
    return worker;
  });
  const skip = spyOn(ParseContext, "getSkippingParser");
  try {
    const text = "# Title\n\n" + "a".repeat(12000);
    let state = createRawEditorState(text);
    const session = state.field(asyncMarkdownSession);
    try {
      for (let i = 0; i < 3; i++) {
        session.mount(state);
        if (i === 1) {
          // Prepare a replacement state without delivering a view update.
          state = state.update({ changes: { from: 1, insert: "#" } }).state;
        }
        session.destroy();
      }
      expect(skip.mock.calls.length).toBeGreaterThanOrEqual(2);
      expect(skip.mock.calls.every(([until]) => !until)).toBe(true);
      expect(workers.every((worker) => worker.terminated)).toBe(true);
      session.mount(state);
      ensureSyntaxTree(state, state.doc.length, 100);
      expect(syntaxTreeAvailable(state)).toBe(false);
      const wait = skip.mock.calls[skip.mock.calls.length - 1]?.[0];
      expect(wait).toBeDefined();
      expect(workers).toHaveLength(4);
      workers[3].complete();
      await wait;
      expect(
        ensureSyntaxTree(state, state.doc.length, 100)?.topNode.firstChild?.name
      ).toBe("ATXHeading2");
      expect(state.field(rawText)).toBe("#" + text);
      expect(state.field(editorFaultSession).fault).toBeNull();
      expect(session.snapshot()).toMatchObject({ started: 4, completed: 1 });
    } finally {
      session.destroy();
    }
  } finally {
    skip.mockRestore();
  }
});

for (const replacement of ["short", "X".repeat(12000)]) {
  test(`replacing a pending document (${replacement.length} units) wakes only a retained view`, async () => {
    setMarkdownWorkerFactory(() => new ControlledWorker());
    for (const remount of [true, false]) {
      const state = createRawEditorState("a".repeat(12000));
      const session = state.field(asyncMarkdownSession);
      try {
        session.mount(state);
        const previous = session.request(state.doc);
        let woke = false;
        void previous.promise.then(() => {
          woke = true;
        });
        const next = state.update({
          changes: { from: 0, to: state.doc.length, insert: replacement },
        }).state;
        if (remount) {
          session.destroy();
          session.mount(next);
        }
        await Promise.resolve();
        await Promise.resolve();
        expect(woke).toBe(!remount);
        expect(next.field(rawText)).toBe(replacement);
      } finally {
        session.destroy();
      }
    }
  });
}

test("a queued edit subscribes to its own completion while the previous parse is running", async () => {
  const worker = new ControlledWorker();
  setMarkdownWorkerFactory(() => worker);
  let state = createRawEditorState("# Title\n\n" + "a".repeat(12000));
  const session = state.field(asyncMarkdownSession);
  const skip = spyOn(ParseContext, "getSkippingParser");
  try {
    session.mount(state);
    state = state.update({ changes: { from: 0, to: 1, insert: "X" } }).state;
    ensureSyntaxTree(state, state.doc.length, 100);
    const wait = skip.mock.calls[skip.mock.calls.length - 1]?.[0];
    expect(wait).toBeDefined();
    let ready = false;
    const wake = wait!.then(() => {
      ready = true;
    });
    expect(worker.requests).toHaveLength(1);
    worker.complete();
    await Promise.resolve();
    expect(ready).toBe(false);
    expect(worker.requests).toHaveLength(2);
    worker.complete();
    await wake;
    expect(ready).toBe(true);
    expect(
      ensureSyntaxTree(state, state.doc.length, 100)?.topNode.firstChild?.name
    ).toBe("Paragraph");
    expect(session.snapshot().staleDiscarded).toBe(1);
  } finally {
    session.destroy();
    skip.mockRestore();
  }
});

for (const [route, body] of [
  [
    "multiline",
    ("**bold** [link](local.md) " + "abcdefghij ".repeat(21) + "\n\n").repeat(
      2000
    ),
  ],
  ["long line", "**x** ".repeat(2000)],
]) {
  test(`ready ${route} remount keeps the tree without restarting the worker, then reparses edits and undo`, async () => {
    setMarkdownWorkerFactory(
      () =>
        new Worker(new URL("./markdown-parser.worker.ts", import.meta.url).href)
    );
    const original = "# 文档\n\n" + body + "\n\n# 尾部\n\n末段\n";
    let state = createRawEditorState(original);
    const session = state.field(asyncMarkdownSession);
    session.mount(state);
    async function finish(started: number, firstNode: string) {
      // Observe a request already sent by the editor. Do not start one here.
      await Promise.resolve();
      expect(session.snapshot().started).toBe(started);
      const request = session.request(state.doc);
      await request.promise;
      expect(request.tree).toBeDefined();
      expect(ensureSyntaxTree(state, state.doc.length, 1000)).toBe(
        request.tree!
      );
      state = state.update({}).state;
      expect(syntaxTreeAvailable(state)).toBe(true);
      expect(syntaxTree(state)).toBe(request.tree!);
      expect(syntaxTree(state).topNode.firstChild?.name).toBe(firstNode);
    }
    try {
      await finish(1, "ATXHeading1");
      const ready = syntaxTree(state);
      for (let i = 0; i < 2; i++) {
        session.destroy();
        state = state.update({ selection: { anchor: i } }).state;
        session.mount(state);
        await Promise.resolve();
        expect(session.snapshot()).toMatchObject({
          started: 1,
          completed: 1,
          terminated: 1,
          runningCount: 0,
          pendingCount: 0,
          treeAccountedBytes: 0,
          textReferenceCount: 0,
        });
        expect(syntaxTree(state)).toBe(ready);
      }
      state = state.update({ changes: { from: 0, to: 1, insert: "A" } }).state;
      await finish(2, "Paragraph");
      expect(
        undo({
          state,
          dispatch: (tr) => {
            state = tr.state;
          },
        })
      ).toBe(true);
      await finish(3, "ATXHeading1");
      expect(state.field(rawText)).toBe(original);
      expect(state.field(editorFaultSession).fault).toBeNull();
    } finally {
      session.destroy();
    }
  });
}

test("a worker tree published for the first viewport survives remount and scrolling to the end", async () => {
  setMarkdownWorkerFactory(
    () =>
      new Worker(new URL("./markdown-parser.worker.ts", import.meta.url).href)
  );
  const text = "# 文档\n\n" + ("a".repeat(255) + "\n\n").repeat(2000);
  let state = createRawEditorState(text);
  const session = state.field(asyncMarkdownSession);
  session.mount(state);
  try {
    const first = session.request(state.doc);
    await first.promise;
    expect(first.tree).toBeDefined();
    expect(ensureSyntaxTree(state, 103000, 1000)).toBe(first.tree!);
    state = state.update({}).state;
    expect(syntaxTreeAvailable(state, 103000)).toBe(true);
    expect(syntaxTreeAvailable(state)).toBe(false);
    expect(syntaxTree(state)).toBe(first.tree!);
    session.destroy();
    session.mount(state);
    await Promise.resolve();
    expect(session.snapshot()).toMatchObject({
      started: 1,
      completed: 1,
      terminated: 1,
      treeAccountedBytes: first.cost!.accountedBytes,
    });
    expect(ensureSyntaxTree(state, state.doc.length, 1000)).toBe(first.tree!);
    expect(syntaxTreeAvailable(state)).toBe(true);
    expect(session.snapshot().started).toBe(1);
    // After an equal-length edit the old accepted tree must not mask a
    // new pending request, even if that request is interrupted by unmount.
    state = state.update({ changes: { from: 0, to: 1, insert: "A" } }).state;
    session.destroy();
    session.mount(state);
    expect(session.snapshot().started).toBe(2);
    await session.request(state.doc).promise;
    expect(
      ensureSyntaxTree(state, state.doc.length, 1000)?.topNode.firstChild?.name
    ).toBe("Paragraph");
  } finally {
    session.destroy();
  }
});

test("multiline routing decides before the first synchronous parse and preserves independent presentation", () => {
  const parser = spyOn(BomAwareParser.prototype, "createParse");
  const worker = new ControlledWorker();
  setMarkdownWorkerFactory(() => worker);
  try {
    const state = createRawEditorState(
      "x\n".repeat(BACKGROUND_ENTER_UNITS / 2)
    );
    expect(parser).not.toHaveBeenCalled();
    expect(state.field(longLineProtection)).toEqual([]);
    expect(state.field(largeDocumentParsing)).toBe(true);
    expect(syntaxTreeAvailable(state, state.doc.length)).toBe(false);
    const session = state.field(asyncMarkdownSession);
    expect(worker.requests).toHaveLength(0);
    session.activate();
    expect(worker.requests).toHaveLength(1);
    worker.complete();
    expect(ensureSyntaxTree(state, state.doc.length, 100)?.length).toBe(
      state.doc.length
    );
    session.destroy();
  } finally {
    parser.mockRestore();
  }
});

test("total-size hysteresis survives boundary edits/undo and cancels only below exit with no long line", async () => {
  const workers: ControlledWorker[] = [];
  setMarkdownWorkerFactory(() => {
    const worker = new ControlledWorker();
    workers.push(worker);
    return worker;
  });
  let state = createRawEditorState(
    "x\n".repeat(BACKGROUND_ENTER_UNITS / 2 - 1)
  );
  const session = state.field(asyncMarkdownSession);
  session.activate();
  expect(needsBackgroundParsing(state)).toBe(false);
  const edit = (from: number, to: number, insert: string) => {
    state = state.update({ changes: { from, to, insert } }).state;
  };
  edit(state.doc.length, state.doc.length, "x\n");
  await Promise.resolve();
  expect(workers).toHaveLength(1);
  expect(needsBackgroundParsing(state)).toBe(true);
  for (let i = 0; i < 3; i++) {
    edit(state.doc.length - 2, state.doc.length, "");
    edit(state.doc.length, state.doc.length, "x\n");
  }
  await Promise.resolve();
  expect(workers).toHaveLength(1);
  expect(workers[0].terminated).toBe(false);
  const late = workers[0].onerror;
  edit(BACKGROUND_EXIT_UNITS - 2, state.doc.length, "");
  expect(needsBackgroundParsing(state)).toBe(false);
  expect(workers[0].terminated).toBe(true);
  late?.(new ErrorEvent("error"));
  expect(state.field(editorFaultSession).fault).toBeNull();
  const dispatch = (transaction: import("@codemirror/state").Transaction) => {
    state = transaction.state;
  };
  expect(undo({ state, dispatch })).toBe(true);
  // Ungrouped synthetic transactions may undo the whole edit group; redo must
  // nevertheless preserve raw history and the appropriate routing decision.
  expect(redo({ state, dispatch })).toBe(true);
  expect(state.doc.length).toBe(BACKGROUND_EXIT_UNITS - 2);
  expect(needsBackgroundParsing(state)).toBe(false);
  edit(0, state.doc.length, "z".repeat(10_000));
  await Promise.resolve();
  expect(state.field(largeDocumentParsing)).toBe(false);
  expect(needsBackgroundParsing(state)).toBe(true);
  expect(workers).toHaveLength(2);
  session.destroy();
});

test("accepted over-budget active tree stays ready and fault-free until explicit disposal", () => {
  const raw = "**bold** [link](local.md) &amp; \\* ".repeat(16_000);
  expect(new TextEncoder().encode(raw).byteLength).toBeLessThan(1024 * 1024);
  const worker = new ControlledWorker();
  setMarkdownWorkerFactory(() => worker);
  const state = createRawEditorState(raw);
  const session = state.field(asyncMarkdownSession);
  session.activate();
  expect(syntaxTreeAvailable(state, state.doc.length)).toBe(false);
  worker.complete();
  const tree = ensureSyntaxTree(state, state.doc.length, 100);
  expect(tree?.length).toBe(raw.length);
  expect(syntaxTreeAvailable(state, state.doc.length)).toBe(true);
  expect(tree && encodeMarkdownTree(tree)).toEqual(
    encodeMarkdownTree(new BomAwareParser(documentMarkdownParser).parse(raw))
  );
  const held = session.snapshot();
  expect(held.treeAccountedBytes).toBeGreaterThan(held.activeTreeBudgetBytes);
  expect(held.pinnedExcessBytes).toBe(
    held.treeAccountedBytes - held.totalBudgetBytes
  );
  expect(held.runningCount).toBe(0);
  expect(held.pendingCount).toBe(0);
  expect(state.field(editorFaultSession).fault).toBeNull();
  expect(state.field(rawText)).toBe(raw);
  expect(worker.terminated).toBe(false);
  expect(ensureSyntaxTree(state, state.doc.length, 100)).toBe(tree);
  expect(worker.requests.length).toBe(1);
  session.destroy();
  expect(worker.terminated).toBe(true);
  expect(session.snapshot().treeAccountedBytes).toBe(0);
  expect(session.snapshot().pinnedExcessBytes).toBe(0);
  expect(session.snapshot().textReferenceCount).toBe(0);
  // Releasing our reference is not a claim that CM or the OS freed this tree.
  expect(syntaxTreeAvailable(state, state.doc.length)).toBe(true);
  expect(state.field(rawText)).toBe(raw);
});

test("quiet restart coalesces latest and permits at most one cancellation before completion", async () => {
  setMarkdownWorkPolicy("quiet-restart");
  const workers: ControlledWorker[] = [];
  setMarkdownWorkerFactory(() => {
    const worker = new ControlledWorker();
    workers.push(worker);
    return worker;
  });
  let state = createRawEditorState("x".repeat(10_000));
  const session = state.field(asyncMarkdownSession);
  session.activate();
  for (let i = 0; i < 3; i++)
    state = state.update({ changes: { from: 0, insert: "z" } }).state;
  await Bun.sleep(45);
  expect(workers.length).toBe(2);
  expect(workers[0]?.terminated).toBe(true);
  expect(workers[1]?.requests[0]?.text).toBe(state.doc.toString());
  state = state.update({ changes: { from: 0, insert: "Q" } }).state;
  await Bun.sleep(45);
  expect(workers.length).toBe(2);
  workers[1]?.complete(0);
  expect(workers[1]?.requests.length).toBe(2);
  workers[1]?.complete(1);
  expect(ensureSyntaxTree(state, state.doc.length, 100)).not.toBeNull();
  expect(session.snapshot().restarts).toBe(1);
  session.destroy();
  expect(session.snapshot().runningCount).toBe(0);
  expect(session.snapshot().pendingCount).toBe(0);
});

test("destroy before quiet interval never creates a replacement worker", async () => {
  setMarkdownWorkPolicy("quiet-restart");
  let created = 0;
  setMarkdownWorkerFactory(() => {
    created++;
    return new ControlledWorker();
  });
  let state = createRawEditorState("x".repeat(10_000));
  const session = state.field(asyncMarkdownSession);
  session.activate();
  state = state.update({ changes: { from: 0, insert: "z" } }).state;
  session.destroy();
  await Bun.sleep(45);
  expect(created).toBe(1);
  expect(state.doc.length).toBe(10_001);
  expect(session.snapshot().restarts).toBe(0);
});

test("public skipping parser is unavailable until worker tree; full ready beyond viewport", async () => {
  const worker = new ControlledWorker();
  setMarkdownWorkerFactory(() => worker);
  const state = createRawEditorState(dense);
  expect(worker.requests.length).toBe(0);
  expect(syntaxTreeAvailable(state, state.doc.length)).toBe(false);
  const session = state.field(asyncMarkdownSession);
  session.activate();
  expect(worker.requests.length).toBe(1);
  worker.complete();
  await Promise.resolve();
  const tree = ensureSyntaxTree(state, state.doc.length, 100);
  expect(tree && encodeMarkdownTree(tree)).toEqual(
    encodeMarkdownTree(new BomAwareParser(documentMarkdownParser).parse(dense))
  );
  expect(syntaxTreeAvailable(state, state.doc.length)).toBe(true);
  const beforeRelease = session.snapshot();
  expect(beforeRelease.treeAccountedBytes).toBeGreaterThan(0);
  expect(beforeRelease.treeAccountedBytes).toBe(
    beforeRelease.treeBufferBytes + beforeRelease.treeEstimatedObjectBytes
  );
  expect(beforeRelease.retainedWireBytes).toBe(0);
  expect(beforeRelease.retiredTreeBytes).toBe(0);
  session.destroy();
  expect(worker.terminated).toBe(true);
  expect(session.snapshot().treeAccountedBytes).toBe(0);
  expect(session.snapshot().textReferenceCount).toBe(0);
});

test("running plus latest only; stale completion does not become current tree", async () => {
  const worker = new ControlledWorker();
  setMarkdownWorkerFactory(() => worker);
  let state = createRawEditorState(dense);
  const session = state.field(asyncMarkdownSession);
  session.activate();
  state = state.update({ changes: { from: 0, insert: "A" } }).state;
  state = state.update({ changes: { from: 0, insert: "B" } }).state;
  await Promise.resolve();
  expect(worker.requests.length).toBe(1);
  worker.complete(0);
  expect(worker.requests.length).toBe(2);
  expect(worker.requests[1]?.text).toBe("BA" + dense);
  expect(syntaxTreeAvailable(state, state.doc.length)).toBe(false);
  worker.complete(1);
  expect(ensureSyntaxTree(state, state.doc.length, 100)?.length).toBe(
    state.doc.length
  );
  expect(syntaxTreeAvailable(state, state.doc.length)).toBe(true);
  session.destroy();
});

test("ordinary text and absent factory preserve synchronous parser", () => {
  const worker = new ControlledWorker();
  setMarkdownWorkerFactory(() => worker);
  const state = createRawEditorState("# normal\n**bold**");
  expect(syntaxTreeAvailable(state, state.doc.length)).toBe(true);
  state.field(asyncMarkdownSession).activate();
  expect(worker.requests.length).toBe(0);
  state.field(asyncMarkdownSession).destroy();
  setMarkdownWorkerFactory(undefined);
  const sync = createRawEditorState(dense);
  expect(ensureSyntaxTree(sync, sync.doc.length, 100)).not.toBeNull();
});

test("obsolete structured parse error is ignored and latest text becomes ready", async () => {
  const worker = new ControlledWorker();
  setMarkdownWorkerFactory(() => worker);
  let state = createRawEditorState(dense);
  const session = state.field(asyncMarkdownSession);
  session.activate();
  const oldId = worker.requests[0].requestId;
  state = state.update({ changes: { from: 0, insert: "latest " } }).state;
  await Promise.resolve();
  worker.onmessage?.(
    new MessageEvent("message", {
      data: {
        config: worker.requests[0].config,
        requestId: oldId,
        error: true,
      },
    })
  );
  expect(state.field(editorFaultSession).fault).toBeNull();
  expect(worker.terminated).toBe(false);
  expect(worker.requests).toHaveLength(2);
  expect(worker.requests[1].text).toBe("latest " + dense);
  expect(syntaxTreeAvailable(state, state.doc.length)).toBe(false);
  worker.complete();
  expect(ensureSyntaxTree(state, state.doc.length, 100)?.length).toBe(
    state.doc.length
  );
  expect(syntaxTreeAvailable(state, state.doc.length)).toBe(true);
  session.destroy();
});

test("long to short retires old callbacks; long again starts a fresh worker without reactivation", async () => {
  const first = new ControlledWorker(),
    second = new ControlledWorker();
  let calls = 0;
  setMarkdownWorkerFactory(() => (calls++ === 0 ? first : second));
  let state = createRawEditorState(dense);
  const session = state.field(asyncMarkdownSession);
  session.activate();
  const message = first.onmessage,
    error = first.onerror,
    messageError = first.onmessageerror;
  const request = first.requests[0];
  state = state.update({
    changes: { from: 0, to: state.doc.length, insert: "# short" },
  }).state;
  expect(first.terminated).toBe(true);
  expect(ensureSyntaxTree(state, state.doc.length, 100)?.length).toBe(
    state.doc.length
  );
  expect(syntaxTreeAvailable(state, state.doc.length)).toBe(true);
  message?.(
    new MessageEvent("message", {
      data: {
        config: request.config,
        requestId: request.requestId,
        error: true,
      },
    })
  );
  expect(state.field(editorFaultSession).fault).toBeNull();
  state = state.update({
    changes: { from: 0, to: state.doc.length, insert: dense + " again" },
  }).state;
  await Promise.resolve();
  expect(second.requests).toHaveLength(1);
  message?.(
    new MessageEvent("message", {
      data: {
        config: request.config,
        requestId: request.requestId,
        tree: encodeMarkdownTree(
          new BomAwareParser(documentMarkdownParser).parse(request.text)
        ),
      },
    })
  );
  error?.(new ErrorEvent("error"));
  messageError?.(new MessageEvent("messageerror"));
  expect(state.field(editorFaultSession).fault).toBeNull();
  expect(second.terminated).toBe(false);
  expect(syntaxTreeAvailable(state, state.doc.length)).toBe(false);
  second.complete();
  expect(ensureSyntaxTree(state, state.doc.length, 100)?.length).toBe(
    state.doc.length
  );
  expect(syntaxTreeAvailable(state, state.doc.length)).toBe(true);
  session.destroy();
});

test("worker failure reports parser fault without synchronous retry", () => {
  setMarkdownWorkerFactory(() => {
    throw new Error("worker denied");
  });
  const state = createRawEditorState(dense);
  state.field(asyncMarkdownSession).activate();
  expect(state.field(editorFaultSession).fault).toBe("parser");
  expect(syntaxTreeAvailable(state, state.doc.length)).toBe(false);
});

test("a full-length placeholder restarts on remount and ignores retired worker errors", () => {
  const first = new ControlledWorker(),
    second = new ControlledWorker();
  let calls = 0;
  setMarkdownWorkerFactory(() => (calls++ === 0 ? first : second));
  const state = createRawEditorState(dense);
  const session = state.field(asyncMarkdownSession);
  session.mount(state);
  const staleError = first.onerror,
    staleDecodeError = first.onmessageerror;
  session.destroy();
  expect(syntaxTree(state).length).toBe(state.doc.length);
  expect(syntaxTreeAvailable(state)).toBe(false);
  session.mount(state);
  expect(second.requests).toHaveLength(1);
  staleError?.(new ErrorEvent("error"));
  staleDecodeError?.(new MessageEvent("messageerror"));
  expect(state.field(editorFaultSession).fault).toBeNull();
  expect(second.terminated).toBe(false);
  second.complete();
  expect(ensureSyntaxTree(state, state.doc.length, 100)?.length).toBe(
    state.doc.length
  );
  session.destroy();
});

test("wire round trip preserves node positions, type props, BOM and contextHash", () => {
  const parser = new BomAwareParser(documentMarkdownParser);
  const tree = parser.parse(
    "\uFEFF# heading\n\n> quote **bold**\n\n- item\n\n```js\na\n```\n".repeat(
      100
    )
  );
  const restored = decodeMarkdownTree(
    structuredClone(encodeMarkdownTree(tree))
  );
  expect(encodeMarkdownTree(restored)).toEqual(encodeMarkdownTree(tree));
  const compare = (a: Tree, b: Tree) => {
    expect(b.type).toBe(a.type);
    expect(b.positions).toEqual(a.positions);
    expect(b.length).toBe(a.length);
    expect(b.prop(NodeProp.contextHash)).toBe(a.prop(NodeProp.contextHash));
    for (let i = 0; i < a.children.length; i++) {
      const left = a.children[i],
        right = b.children[i];
      if (left instanceof Tree && right instanceof Tree) compare(left, right);
      else expect(right).toEqual(left);
    }
  };
  compare(tree, restored);
  const alien = new NodeProp<number>({ perNode: true });
  expect(() =>
    encodeMarkdownTree(new Tree(tree.type, [], [], 0, [[alien, 1]]))
  ).toThrow();
});
