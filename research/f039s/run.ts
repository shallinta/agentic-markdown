import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";

// Follow F-039m: use the same ESM StateFields as the desktop controller.
import { undoDepth } from "../../apps/desktop/node_modules/@codemirror/commands/dist/index.js";
import {
  ensureSyntaxTree,
  language,
  syntaxTree,
} from "../../apps/desktop/node_modules/@codemirror/language/dist/index.js";
import { Transaction } from "../../apps/desktop/node_modules/@codemirror/state/dist/index.js";
import {
  asyncMarkdownSession,
  setMarkdownWorkerFactory,
  type MarkdownParseSession,
} from "../../apps/desktop/src/client/async-markdown";
import { needsBackgroundParsing } from "../../apps/desktop/src/client/background-parsing";
import {
  createDocumentController,
  type DocumentTransport,
} from "../../apps/desktop/src/client/documents";
import { prepareEditorViewState } from "../../apps/desktop/src/client/editor-view-sync";
import {
  headingStructureReady,
  headingStructureState,
  headingStructureSteps,
} from "../../apps/desktop/src/client/heading-structure";
import {
  estimateMarkdownTreeCost,
  MARKDOWN_DERIVED_TOTAL_BUDGET as budget,
} from "../../apps/desktop/src/client/markdown-cache-cost";
import { rawText } from "../../apps/desktop/src/client/raw-buffer";
import type { DocumentSnapshot } from "../../apps/desktop/src/shared/documents";
import { analyzeTextFidelity } from "../../apps/desktop/src/shared/text-fidelity";

function fixture(i: number): DocumentSnapshot {
  const line = "**bold** [link](local.md) " + "abcdefghij ".repeat(21);
  const text =
    "# 文档" +
    i +
    "\n\n" +
    (i < 2 ? (line + "\n\n").repeat(2000) : "**x** ".repeat(2000)) +
    "\n\n# 尾部\n\n末段\n";
  const suffix = String(i).padStart(12, "0");
  return {
    documentId: "11111111-1111-4111-8111-" + suffix,
    handle: "22222222-2222-4222-8222-" + suffix,
    locationId: "33333333-3333-4333-8333-" + suffix,
    displayPath: "/synthetic/" + i + ".md",
    explicitStandalone: false,
    fileName: "fixture-" + i + ".md",
    revision: 1,
    text,
    hash: createHash("sha256").update(text).digest("hex"),
    fidelity: analyzeTextFidelity(text),
    byteLength: Buffer.byteLength(text),
    writeCapability: { writable: true, reason: "writable" },
  };
}
async function profile(count: number) {
  const docs = Array.from({ length: count }, (_, i) => fixture(i));
  const unexpected = () => Promise.reject(Error("unexpected operation"));
  const transport: DocumentTransport = {
    selectDocument: unexpected,
    readDocument: unexpected,
    cancelDocument: unexpected,
    releaseDocument: () => Promise.resolve(null),
  };
  const c = createDocumentController(
    transport,
    undefined,
    undefined,
    undefined,
    { activeDocumentInputOnly: true }
  );
  const id = (i: number) => docs[i].documentId;
  const state = (i: number) => c.getEditor(id(i))!.state;
  const views = new Map<
    number,
    { session: MarkdownParseSession; release?: () => void }
  >();
  const cost = (i: number) =>
    estimateMarkdownTreeCost(syntaxTree(state(i))).accountedBytes;
  const sync = (i: number) => {
    assert(
      prepareEditorViewState(
        {
          getEditor: c.getEditor,
          updateEditor: c.updateEditor,
          canWrite: (key) =>
            c.getSnapshot().snapshot?.documentId === key && c.canWrite(key),
        },
        id(i)
      )
    );
  };
  function focus(i: number) {
    c.activateTab(id(i));
    assert.equal(c.getSnapshot().snapshot?.documentId, id(i));
    for (const j of views.keys()) if (state(j).readOnly === (i === j)) sync(j);
  }
  function detach(i: number) {
    const view = views.get(i);
    assert(view);
    view.session.destroy();
    view.release?.();
    views.delete(i);
  }
  async function mount(i: number, split: boolean) {
    assert(!views.has(i));
    sync(i);
    const owner = split ? c.registerVisibleImageView(id(i)) : undefined;
    if (split) assert(owner);
    const s = state(i);
    assert(needsBackgroundParsing(s));
    const session = s.field(asyncMarkdownSession);
    views.set(i, { session, release: owner?.release });
    session.mount(s);
    const ticket = session.request(s.doc);
    await ticket.promise;
    assert(ticket.tree);
    assert(
      ensureSyntaxTree(s, Math.min(103000, s.doc.length), 5000) === ticket.tree
    );
    assert(
      c.updateEditor(
        id(i),
        s.update({ annotations: Transaction.addToHistory.of(false) })
      )
    );
    const steps = headingStructureSteps(state(i));
    let result = steps.next();
    while (!result.done) result = steps.next();
    assert.equal(result.value.sections.length, 2);
    assert(
      c.updateEditor(
        id(i),
        state(i).update({ effects: headingStructureReady.of(result.value) })
      )
    );
    assert(state(i).field(headingStructureState)?.tree === ticket.tree);
    assert(syntaxTree(state(i)) === ticket.tree);
  }
  function inspect(active: number, others: number[]) {
    const m = c.measureMarkdownTrees();
    const { active: a, visible: v, background: b } = m.byRole;
    assert.equal(c.getSnapshot().snapshot?.documentId, id(active));
    assert.equal(a.documents, 1);
    assert.equal(v.documents, others.length);
    assert.equal(b.documents, count - 1 - others.length);
    assert.equal(m.uniqueRoots, 1 + others.length);
    assert.equal(a.accountedBytes, cost(active));
    assert.equal(
      v.accountedBytes,
      others.reduce((sum, i) => sum + cost(i), 0)
    );
    assert.equal(b.accountedBytes, 0);
    const pinned = a.accountedBytes + v.accountedBytes;
    assert.equal(pinned + b.accountedBytes, m.accountedBytes);
    for (let j = 0; j < count; j++) {
      const s = state(j);
      if (j !== active && !others.includes(j)) {
        assert(
          !s.facet(language) &&
            !s.field(asyncMarkdownSession, false) &&
            !s.field(headingStructureState)
        );
      }
      assert.equal(s.field(rawText), docs[j].text + (j === 0 ? "草稿" : ""));
      assert.equal(undoDepth(s), Number(j === 0));
      assert.equal(c.getEditor(id(j))?.revision, Number(j === 0));
    }
    return {
      active: a.accountedBytes,
      otherVisible: v.accountedBytes,
      background: b.accountedBytes,
      total: m.accountedBytes,
      excess: Math.max(0, m.accountedBytes - budget),
      pinnedExcess: Math.max(0, pinned - budget),
    };
  }
  try {
    const current = () => true;
    const restored =
      count === 1
        ? await c.adoptRecoveredPrimaryTab(docs[0], "editing", false, current)
        : await c.adoptRecoveredPrimaryGroup(
            count,
            0,
            (i) =>
              Promise.resolve({
                snapshot: docs[i],
                mode: "editing" as const,
                pinned: false,
              }),
            current,
            () => undefined
          );
    assert(restored);
    assert.equal(c.getSnapshot().tabs.length, count);
    const restoredBackground = c.measureMarkdownTrees().byRole.background;
    assert.equal(restoredBackground.documents, count - 1);
    assert.equal(restoredBackground.accountedBytes, 0);
    {
      const first = state(0);
      assert(
        c.updateEditor(
          id(0),
          first.update({
            changes: { from: first.doc.length, insert: "草稿" },
            userEvent: "input.type",
          })
        )
      );
    }
    let peak = 0;
    for (let i = 0; i < count; i++) {
      if (i) focus(i);
      await mount(i, false);
      peak = Math.max(peak, inspect(i, []).total);
      detach(i);
    }
    focus(0);
    await mount(0, true);
    const one = inspect(0, []);
    const split: Record<string, ReturnType<typeof inspect>> = {};
    if (count > 1) {
      focus(1);
      await mount(1, true);
      split.twoLong = inspect(1, [0]);
      focus(2);
      await mount(2, true);
      split.three = inspect(2, [0, 1]);
      focus(0);
      split.refocused = inspect(0, [1, 2]);
      assert.equal(split.refocused.total, split.three.total);
      detach(1);
      split.reduced = inspect(0, [2]);
      assert.equal(split.reduced.total, one.total + split.three.active);
      detach(2);
      assert.deepEqual(inspect(0, []), one);
    }
    assert(c.runHistory("undo"));
    assert.equal(state(0).field(rawText), docs[0].text);
    assert(!c.isDirty(id(0)));
    detach(0);
    for (const d of docs.slice().reverse()) await c.closeTab(d.documentId);
    assert.equal(c.getSnapshot().tabs.length, 0);
    const empty = c.measureMarkdownTrees();
    assert.equal(empty.accountedBytes, 0);
    assert(Object.values(empty.byRole).every((group) => group.documents === 0));
    return {
      count,
      restoredBackgroundBytes: restoredBackground.accountedBytes,
      peakSingle: peak,
      one,
      split,
    };
  } finally {
    for (const index of views.keys()) detach(index);
    c.dispose();
  }
}
const metadata: unknown = JSON.parse(
  readFileSync(
    join(dirname(process.execPath), "../Resources/version.json"),
    "utf8"
  )
);
assert(
  metadata &&
    typeof metadata === "object" &&
    "version" in metadata &&
    typeof metadata.version === "string" &&
    "hash" in metadata &&
    typeof metadata.hash === "string"
);
const previous = setMarkdownWorkerFactory(
  () =>
    new Worker(
      new URL(
        "../../apps/desktop/src/client/markdown-parser.worker.ts",
        import.meta.url
      ).href
    )
);
try {
  const samples = [];
  for (const count of [1, 5, 20, 50]) samples.push(await profile(count));
  console.info(
    JSON.stringify(
      {
        version: metadata.version,
        build: metadata.hash,
        bun: Bun.version,
        budget,
        samples,
      },
      null,
      2
    )
  );
} finally {
  setMarkdownWorkerFactory(previous);
}
