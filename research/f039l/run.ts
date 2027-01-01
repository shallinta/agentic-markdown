import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";

// Follow F-039c: use the same ESM StateFields as the desktop controller.
import { undoDepth } from "../../apps/desktop/node_modules/@codemirror/commands/dist/index.js";
import {
  ensureSyntaxTree,
  foldedRanges,
  language,
  syntaxTree,
} from "../../apps/desktop/node_modules/@codemirror/language/dist/index.js";
import { Transaction } from "../../apps/desktop/node_modules/@codemirror/state/dist/index.js";
import { asyncMarkdownSession } from "../../apps/desktop/src/client/async-markdown";
import { needsBackgroundParsing } from "../../apps/desktop/src/client/background-parsing";
import {
  createDocumentController,
  type DocumentTransport,
} from "../../apps/desktop/src/client/documents";
import { prepareEditorViewState } from "../../apps/desktop/src/client/editor-view-sync";
import { headingToggleTransaction } from "../../apps/desktop/src/client/heading-folding";
import {
  headingStructureReady,
  headingStructureState,
  headingStructureSteps,
} from "../../apps/desktop/src/client/heading-structure";
import { estimateMarkdownTreeCost } from "../../apps/desktop/src/client/markdown-cache-cost";
import { rawText } from "../../apps/desktop/src/client/raw-buffer";
import {
  moveRealRegionDocument,
  projectRealRegionDocuments,
  type RealRegionAllocation,
} from "../../apps/desktop/src/client/real-document-region-lab";
import { resizeSecondaryPaneDivider } from "../../apps/desktop/src/client/secondary-pane-divider";
import { SECONDARY_MIN_HEIGHT } from "../../apps/desktop/src/client/secondary-pane-height";
import type { DocumentSnapshot } from "../../apps/desktop/src/shared/documents";
import { analyzeTextFidelity } from "../../apps/desktop/src/shared/text-fidelity";

function fixture(i: number, blocks: number): DocumentSnapshot {
  const text =
    (
      "# 文档" +
      i +
      "\n\n" +
      "**bold** [link](local.md) &amp; ".repeat(4) +
      "\n\n~~~ts\nlet n = 1\n~~~\n\n"
    ).repeat(blocks) + "# 尾部\n\n末段\n";
  const suffix = String(i).padStart(12, "0");
  return {
    documentId: "11111111-1111-4111-8111-" + suffix,
    handle: "22222222-2222-4222-8222-" + suffix,
    fileName: "fixture-" + i + ".md",
    revision: 1,
    text,
    hash: createHash("sha256").update(text).digest("hex"),
    fidelity: analyzeTextFidelity(text),
    byteLength: Buffer.byteLength(text),
    writeCapability: { writable: true, reason: "writable" },
  };
}
async function profile(blocks: number) {
  const docs = [0, 1, 2].map((i) => fixture(i, blocks));
  const ids = docs.map((doc) => doc.documentId);
  let opened = 0;
  const unexpected = () => Promise.reject(Error("unexpected operation"));
  const transport: DocumentTransport = {
    selectDocument: (request) =>
      Promise.resolve({ ...request, ok: true, snapshot: docs[opened++] }),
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
  const mounted = new Map<number, { release(): void }>();
  function editor(i: number) {
    const e = c.getEditor(ids[i]);
    assert(e);
    return e;
  }
  function active(i: number) {
    return c.getSnapshot().snapshot?.documentId === ids[i];
  }
  function mount(i: number) {
    assert(!mounted.has(i));
    assert(
      prepareEditorViewState(
        {
          getEditor: c.getEditor,
          updateEditor: c.updateEditor,
          canWrite: () => active(i),
        },
        ids[i]
      )
    );
    const owner = c.registerVisibleImageView(ids[i]);
    assert(owner);
    mounted.set(i, owner);
    finishParsing(i);
  }
  function finishParsing(i: number) {
    const state = editor(i).state;
    assert(!needsBackgroundParsing(state));
    // Finish regular synchronous parsing outside a timed UI transaction.
    assert(ensureSyntaxTree(state, state.doc.length, 5000));
    assert(
      c.updateEditor(
        ids[i],
        state.update({ annotations: Transaction.addToHistory.of(false) })
      )
    );
    assert.equal(syntaxTree(editor(i).state).length, state.doc.length);
  }
  function unmount(i: number) {
    const owner = mounted.get(i);
    assert(owner);
    owner.release();
    mounted.delete(i);
  }
  function focus(i: number) {
    c.activateTab(ids[i]);
    assert(active(i));
    for (const j of mounted.keys()) {
      const state = editor(j).state;
      if (state.readOnly === active(j))
        assert(
          prepareEditorViewState(
            {
              getEditor: c.getEditor,
              updateEditor: c.updateEditor,
              canWrite: () => active(j),
            },
            ids[j]
          )
        );
    }
    if (!mounted.has(i)) return;
    const state = editor(i).state;
    if (state.field(headingStructureState)) return;
    const steps = headingStructureSteps(state);
    let next = steps.next();
    while (!next.done) next = steps.next();
    assert(
      c.updateEditor(
        ids[i],
        state.update({
          effects: headingStructureReady.of(next.value),
          annotations: Transaction.addToHistory.of(false),
        })
      )
    );
  }
  const viewport = (i: number) => ({
    from: 2,
    offset: 4 + i,
    ratio: (i + 1) / 4,
    revision: 1,
  });
  const rows: ReturnType<typeof inspect>[] = [];
  function inspect(
    phase: string,
    expectedTrees: number[],
    expectedIndexes: number[]
  ) {
    let treeBytes = 0,
      bufferBytes = 0,
      headings = 0,
      code = 0;
    const trees: number[] = [],
      indexes: number[] = [];
    for (const [i, id] of ids.entries()) {
      const { state, revision } = editor(i);
      assert.equal(revision, 1);
      assert.equal(
        c.getSnapshot().tabs.find((t) => t.documentId === id)?.revision,
        1
      );
      assert.equal(state.field(rawText), docs[i].text + "草稿");
      assert(c.isDirty(id));
      assert.equal(undoDepth(state), 1);
      assert.equal(c.getMode(id), i === 2 ? "source" : "editing");
      assert.deepEqual(
        [state.selection.main.anchor, state.selection.main.head],
        [2, 4]
      );
      assert.deepEqual(c.getViewport(id), viewport(i));
      assert.equal(foldedRanges(state).size, 1);
      const tree = syntaxTree(state),
        index = state.field(headingStructureState);
      const session = state.field(asyncMarkdownSession, false);
      assert.equal(!!state.facet(language), !!tree.length);
      assert.equal(!!session, !!tree.length);
      if (tree.length) {
        trees.push(i);
        assert.equal(tree.length, state.doc.length);
        const cost = estimateMarkdownTreeCost(tree);
        treeBytes += cost.accountedBytes;
        bufferBytes += cost.bufferBytes;
      }
      if (index) {
        assert.equal(index.tree, tree);
        assert.equal(index.sections.length, blocks + 1);
        assert.equal(index.code.length, blocks);
        indexes.push(i);
        headings += index.sections.length;
        code += index.code.length;
      }
    }
    assert.deepEqual(trees, expectedTrees);
    assert.deepEqual(indexes, expectedIndexes);
    return {
      phase,
      views: mounted.size,
      trees: trees.length,
      indexes: indexes.length,
      treeBytes,
      bufferBytes,
      headings,
      code,
    };
  }
  try {
    let allocation: RealRegionAllocation = {
      totalHeight: 320,
      heights: [],
      ids: [],
    };
    // Only the current main tab is mounted. Moving a tab across regions
    // replaces its view even though the document identity stays the same.
    let main: string | undefined;
    function syncViews() {
      const { tabs, snapshot } = c.getSnapshot();
      const layout = projectRealRegionDocuments(
        tabs,
        snapshot?.documentId,
        allocation,
        main
      );
      assert(layout);
      const next = layout.mainCurrent?.documentId;
      const visible = new Set(
        layout.secondary
          .filter((_, j) => layout.allocation.heights[j] > SECONDARY_MIN_HEIGHT)
          .map((tab) => tab.documentId)
      );
      if (next) visible.add(next);
      for (const i of mounted.keys()) {
        if (!visible.has(ids[i]) || (ids[i] === main) !== (ids[i] === next))
          unmount(i);
      }
      main = next;
      for (const [i, id] of ids.entries())
        if (visible.has(id) && !mounted.has(i)) mount(i);
    }
    for (const [i, id] of ids.entries()) {
      await c.select();
      assert(active(i));
      syncViews();
      const state = editor(i).state;
      assert(
        c.updateEditor(
          id,
          state.update({
            changes: { from: state.doc.length, insert: "草稿" },
            userEvent: "input.type",
            selection: { anchor: 2, head: 4 },
          })
        )
      );
      if (i === 2) assert(c.toggleSourceMode());
      const capture = c.registerViewportCapture(id, () => viewport(i));
      capture.capture();
      capture.release();
      if (i) {
        const moved = moveRealRegionDocument(c, allocation, "secondary");
        assert(moved.ok);
        allocation = moved.allocation;
        syncViews();
      } else finishParsing(i);
      focus(i);
      const ready = editor(i).state;
      const fold = headingToggleTransaction(
        ready,
        ready.field(headingStructureState)!.sections[0]
      );
      assert(fold && c.updateEditor(id, fold));
    }
    assert.deepEqual(allocation.ids, ids.slice(1));
    function resize(delta: number) {
      const heights = resizeSecondaryPaneDivider(allocation.heights, 0, delta);
      assert(heights);
      allocation = { ...allocation, heights };
      syncViews();
    }
    const all = [0, 1, 2];
    rows.push(inspect("three", all, [1, 2]));
    focus(0);
    focus(1);
    focus(2);
    rows.push(inspect("switch", all, all));
    resize(-160);
    rows.push(inspect("hide-passive", [0, 2], [0, 2]));
    resize(127);
    rows.push(inspect("remount-passive", all, [0, 2]));
    focus(1);
    rows.push(inspect("refocus", all, all));
    resize(-160);
    rows.push(inspect("hide-active", all, all));
    focus(0);
    rows.push(inspect("leave-hidden", [0, 2], [0, 2]));
    resize(127);
    focus(1);
    rows.push(inspect("return", all, all));
    for (const [i, id] of ids.entries()) {
      focus(i);
      assert(c.runHistory("undo"));
      assert.equal(editor(i).state.field(rawText), docs[i].text);
      assert(!c.isDirty(id));
      assert.equal(editor(i).revision, 2);
      unmount(i);
      await c.closeTab(id);
      assert.equal(c.getEditor(id), undefined);
    }
    assert.equal(c.getSnapshot().tabs.length, 0);
    return { blocks, bytesPerDocument: docs[0].byteLength, rows };
  } finally {
    for (const owner of mounted.values()) owner.release();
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
console.info(
  JSON.stringify(
    {
      version: metadata.version,
      build: metadata.hash,
      bun: Bun.version,
      profiles: [await profile(1), await profile(1024)],
    },
    null,
    2
  )
);
