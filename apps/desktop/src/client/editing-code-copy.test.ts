import { expect, test } from "bun:test";

import type { EditorView } from "@codemirror/view";

import { codeCopyTarget, rawCodeTarget } from "./code-copy-target";
import {
  createCurrentCanonical,
  type CurrentCanonicalWorker,
} from "./current-canonical";
import type { CanonicalRequest } from "./current-canonical-protocol";
import { createEditingCodeCopy } from "./editing-code-copy";
import { parseEditingCodeCopy } from "./editing-code-tree";
import { createRawEditorState } from "./raw-buffer";

function setup(raw = "```\na\n```\n\n~~~\nb\n~~~") {
  const source = { documentId: "doc", revision: 1, identity: {}, text: raw };
  const workers: (CurrentCanonicalWorker & { request?: CanonicalRequest })[] =
      [],
    statuses: string[] = [],
    feedback: string[] = [],
    writes: string[] = [];
  let valid = true,
    settle: (() => void) | undefined;
  const make = () =>
    createEditingCodeCopy(
      createCurrentCanonical(
        () => source,
        () => {
          const worker: CurrentCanonicalWorker & {
            request?: CanonicalRequest;
          } = {
            onmessage: null,
            onerror: null,
            onmessageerror: null,
            terminate() {
              /* Transport intentionally retains captured callbacks for stale-reply tests. */
            },
            postMessage(request) {
              worker.request = request;
            },
          };
          workers.push(worker);
          return worker;
        },
        "editing-semantic"
      ),
      (text) => {
        writes.push(text);
        return new Promise((resolve) => {
          settle = resolve;
        });
      },
      (status) => statuses.push(status),
      (status) => feedback.push(status)
    );
  const owner = make();
  const ticket = (second = false) => ({
    raw,
    target: {
      kind: "FencedCode" as const,
      from: second ? 11 : 0,
      to: second ? raw.length : 9,
    },
    valid: () => valid,
  });
  const reply = (index = workers.length - 1, ok = true) => {
    const worker = workers[index],
      request = worker.request!;
    worker.onmessage?.({
      data: ok
        ? {
            ok: true,
            result: {
              ...request,
              tree: parseEditingCodeCopy(raw),
              milliseconds: 1,
            },
          }
        : { ok: false },
    } as MessageEvent);
  };
  return {
    owner,
    make,
    ticket,
    reply,
    workers,
    statuses,
    feedback,
    writes,
    invalidate: () => {
      valid = false;
    },
    settle: () => settle?.(),
  };
}
test("copying indented code separates colliding breaks but keeps real CRLF", async () => {
  for (const indent of [" ", "  ", "   "]) {
    const raw =
      "\uFEFF" +
      indent +
      "~~~Js\r\n" +
      indent +
      "// 中文🙂\r" +
      indent +
      "\n\tconst n = 42;\r\n" +
      indent +
      "end\n ~~~";
    const state = createRawEditorState(raw);
    const view = {
      state,
      posAtCoords: () => state.doc.toString().indexOf("const"),
    } as unknown as EditorView;
    const target = codeCopyTarget(view, 0, 0)!;
    expect(target.kind).toBe("FencedCode");
    const h = setup(raw);
    try {
      h.owner.open({ raw, target, valid: () => true });
      h.reply();
      await Promise.resolve();
      expect(h.owner.select()).toBe(true);
      expect(h.writes).toEqual([
        "// 中文🙂\n\n" +
          " ".repeat(4 - indent.length) +
          "const n = 42;\r\nend",
      ]);
      h.settle();
      await Promise.resolve();
    } finally {
      h.owner.dispose();
    }
  }
});

test("an indented blank at EOF survives copying even with uniform line breaks", () => {
  for (const eol of ["\n", "\r", "\r\n"]) {
    for (const prefix of ["", "前\r\n\r\n"]) {
      const raw = prefix + ["  ~~~js", "  abc", "  "].join(eol);
      const { children } = parseEditingCodeCopy(raw);
      const code = children[children.length - 1];
      expect(code?.type === "code" && code.value).toBe("abc" + eol);
    }
  }
});

test("frontmatter raw target and editing canonical owner copy only real body code", async () => {
  const raw =
    "\uFEFF---\r\n```js\r\nfake\r\n```\r\n---\r\n\r\n```js\r\nconst real = 1\r\n```";
  const state = createRawEditorState(raw);
  let position = state.doc.toString().indexOf("fake");
  const view = { state, posAtCoords: () => position } as unknown as EditorView;
  expect(codeCopyTarget(view, 0, 0)).toBeNull();
  position = state.doc.toString().indexOf("const real");
  const target = codeCopyTarget(view, 0, 0);
  expect(target?.kind).toBe("FencedCode");
  const conversion = rawCodeTarget(raw, target!);
  let result = conversion.next();
  while (!result.done) result = conversion.next();
  expect(raw.slice(result.value.from, result.value.to)).toBe(
    "```js\r\nconst real = 1\r\n```"
  );
  const h = setup(raw);
  try {
    h.owner.open({ raw, target: target!, valid: () => true });
    h.reply();
    await Promise.resolve();
    expect(h.statuses[h.statuses.length - 1]).toBe("ready");
    expect(h.owner.select()).toBe(true);
    expect(h.writes).toEqual(["const real = 1"]);
    h.settle();
    await Promise.resolve();
  } finally {
    h.owner.dispose();
  }
});
test("Emoji grammar retains actual code target and canonical copy owner", async () => {
  const raw = ":smile:\r\n\r\n```js\r\nconst x = ':smile:'\r\n```\r\n\r\n:+1:";
  const state = createRawEditorState(raw);
  const view = {
    state,
    posAtCoords: () => state.doc.toString().indexOf("const x"),
  } as unknown as EditorView;
  const target = codeCopyTarget(view, 0, 0);
  expect(target?.kind).toBe("FencedCode");
  expect(
    codeCopyTarget(
      { state, posAtCoords: () => 2 } as unknown as EditorView,
      0,
      0
    )
  ).toBeNull();
  const h = setup(raw);
  try {
    h.owner.open({ raw, target: target!, valid: () => true });
    h.reply();
    await Promise.resolve();
    expect(h.statuses[h.statuses.length - 1]).toBe("ready");
    expect(h.owner.select()).toBe(true);
    expect(h.writes).toEqual(["const x = ':smile:'"]);
    h.settle();
    await Promise.resolve();
  } finally {
    h.owner.dispose();
  }
});
test("SubSup grammar retains actual code target and canonical copy owner", async () => {
  const raw =
    "^before^\r\n\r\n```js\r\nconst x = '^literal~'\r\n```\r\n\r\n~after~";
  const state = createRawEditorState(raw);
  const view = {
    state,
    posAtCoords: () => state.doc.toString().indexOf("const x"),
  } as unknown as EditorView;
  const target = codeCopyTarget(view, 0, 0);
  expect(target?.kind).toBe("FencedCode");
  const h = setup(raw);
  try {
    h.owner.open({ raw, target: target!, valid: () => true });
    h.reply();
    await Promise.resolve();
    expect(h.statuses[h.statuses.length - 1]).toBe("ready");
    expect(h.owner.select()).toBe(true);
    expect(h.writes).toEqual(["const x = '^literal~'"]);
    h.settle();
    await Promise.resolve();
  } finally {
    h.owner.dispose();
  }
});
test("highlight grammar retains actual code target and canonical copy owner", async () => {
  const raw =
    "==before==\r\n\r\n```js\r\nconst x = '==literal=='\r\n```\r\n\r\n==after==";
  const state = createRawEditorState(raw);
  const view = {
    state,
    posAtCoords: () => state.doc.toString().indexOf("const x"),
  } as unknown as EditorView;
  const target = codeCopyTarget(view, 0, 0);
  expect(target?.kind).toBe("FencedCode");
  const h = setup(raw);
  try {
    h.owner.open({ raw, target: target!, valid: () => true });
    h.reply();
    await Promise.resolve();
    expect(h.statuses[h.statuses.length - 1]).toBe("ready");
    expect(h.owner.select()).toBe(true);
    expect(h.writes).toEqual(["const x = '==literal=='"]);
    h.settle();
    await Promise.resolve();
  } finally {
    h.owner.dispose();
  }
});
test("open A then B cancels old preparation and synchronously copies only B", async () => {
  const h = setup();
  h.owner.open(h.ticket());
  const late = h.workers[0].onmessage;
  h.owner.open(h.ticket(true));
  h.reply();
  await Promise.resolve();
  late?.({ data: { ok: false } } as MessageEvent);
  expect(h.statuses[h.statuses.length - 1]).toBe("ready");
  expect(h.owner.select()).toBe(true);
  expect(h.writes).toEqual(["b"]);
  h.owner.close();
  h.settle();
  await Promise.resolve();
  expect(h.feedback[h.feedback.length - 1]).toBe("success");
  h.owner.dispose();
});
test("close cancels preparation, explicit retry does not copy, stale select refuses", async () => {
  const h = setup();
  h.owner.open(h.ticket());
  h.reply(undefined, false);
  await Promise.resolve();
  expect(h.statuses[h.statuses.length - 1]).toBe("failed");
  h.owner.retry();
  h.reply();
  await Promise.resolve();
  expect(h.statuses[h.statuses.length - 1]).toBe("ready");
  expect(h.writes).toEqual([]);
  h.invalidate();
  expect(h.owner.select()).toBe(false);
  h.owner.close();
  expect(h.owner.select()).toBe(false);
  h.owner.dispose();
});
test("effect-style dispose and fresh setup remains usable and late write feedback is hidden", async () => {
  const h = setup();
  h.owner.open(h.ticket());
  h.owner.dispose();
  const fresh = h.make();
  fresh.open(h.ticket());
  h.reply();
  await Promise.resolve();
  expect(fresh.select()).toBe(true);
  fresh.invalidate();
  h.settle();
  await Promise.resolve();
  expect(h.feedback).not.toContain("success");
  fresh.dispose();
});
