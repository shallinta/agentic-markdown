import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";

// Directory imports resolve to CJS in Bun. Use the desktop's ESM instances:
// StateField identity must match the controller's, especially for history.
import { undoDepth } from "../../apps/desktop/node_modules/@codemirror/commands/dist/index.js";
import {
  foldedRanges,
  language,
  syntaxTree,
  syntaxTreeAvailable,
} from "../../apps/desktop/node_modules/@codemirror/language/dist/index.js";
import { Transaction } from "../../apps/desktop/node_modules/@codemirror/state/dist/index.js";
import { asyncMarkdownSession } from "../../apps/desktop/src/client/async-markdown";
import {
  createDocumentController,
  type DocumentTransport,
} from "../../apps/desktop/src/client/documents";
import { createEditingImagePool } from "../../apps/desktop/src/client/editing-image-pool";
import {
  editingImageField,
  editingImagesEffect,
} from "../../apps/desktop/src/client/editing-images";
import { editorFoldEntries } from "../../apps/desktop/src/client/editor-fold-state";
import { headingToggleTransaction } from "../../apps/desktop/src/client/heading-folding";
import {
  headingStructureReady,
  headingStructureState,
  headingStructureSteps,
} from "../../apps/desktop/src/client/heading-structure";
import { summarizeImages } from "../../apps/desktop/src/client/image-summary";
import { estimateMarkdownTreeCost } from "../../apps/desktop/src/client/markdown-cache-cost";
import { rawText } from "../../apps/desktop/src/client/raw-buffer";
import type { DocumentSnapshot } from "../../apps/desktop/src/shared/documents";
import { analyzeTextFidelity } from "../../apps/desktop/src/shared/text-fidelity";

function fixture(index: number): DocumentSnapshot {
  const suffix = index.toString(16).padStart(12, "0");
  const text =
    "# 合成 " +
    index +
    "\n\n段落 📖\n\n# 示例\n\n~~~ts\nlet n = 1\n~~~\n\n![样本](a.png)\n";
  return {
    documentId: "11111111-1111-4111-8111-" + suffix,
    handle: "22222222-2222-4222-8222-" + suffix,
    fileName: "fixture-" + index + ".md",
    revision: 1,
    text,
    hash: createHash("sha256").update(text).digest("hex"),
    fidelity: analyzeTextFidelity(text),
    byteLength: Buffer.byteLength(text),
    writeCapability: { writable: true, reason: "writable" },
  };
}

async function measure(count: number) {
  const docs = Array.from({ length: count }, (_, i) => fixture(i));
  let opened = 0;
  const unexpected = () =>
    Promise.reject(new Error("unexpected document request"));
  const transport: DocumentTransport = {
    selectDocument: (request) =>
      Promise.resolve({ ...request, ok: true, snapshot: docs[opened++] }),
    readDocument: unexpected,
    cancelDocument: unexpected,
    releaseDocument: () => Promise.resolve(null),
  };
  const controller = createDocumentController(transport, () =>
    Promise.resolve(false)
  );
  const source = (i: number) => i % 2 === 1;
  const draft = (i: number) => (i % 3 === 0 ? "草稿" : "");
  const editor = (i: number) => {
    const e = controller.getEditor(docs[i].documentId);
    assert(e);
    return e;
  };
  let builds = 0,
    imagesBuilt = 0,
    inactiveChecks = 0;
  function populate(i: number, first: boolean) {
    const { documentId: id, handle } = docs[i];
    const state = editor(i).state;
    assert.equal(controller.getSnapshot().snapshot?.documentId, id);
    assert(syntaxTreeAvailable(state, state.doc.length));
    const steps = headingStructureSteps(state);
    let result = steps.next();
    while (!result.done) result = steps.next();
    const structure = result.value;
    assert.equal(structure.sections.length, 2);
    assert.equal(structure.code.length, 1);
    const effects = [headingStructureReady.of(structure)];
    assert(
      controller.updateEditor(
        id,
        state.update({
          effects,
          annotations: Transaction.addToHistory.of(false),
        })
      )
    );
    if (first) {
      const fold = headingToggleTransaction(
        editor(i).state,
        structure.sections[0]
      );
      assert(fold && controller.updateEditor(id, fold));
    }
    if (!source(i)) {
      const summary = summarizeImages(editor(i).state.field(rawText));
      assert.equal(summary.images.length, 1);
      // No DOM, no image fetch. The pool lives only for the decoration test.
      const pool = createEditingImagePool(handle, () => Promise.resolve(null));
      try {
        const item = {
          semantic: summary.images[0],
          source: summary.sources[0],
          pool,
          valid: () => true,
        };
        assert(
          controller.updateEditor(
            id,
            editor(i).state.update({
              effects: editingImagesEffect.of({ reset: true, items: [item] }),
              annotations: Transaction.addToHistory.of(false),
            })
          )
        );
        imagesBuilt++;
      } finally {
        pool.dispose();
      }
    }
    builds++;
  }
  function inspect(i: number, active: boolean) {
    const { documentId: id, text, revision } = docs[i];
    const e = editor(i),
      state = e.state;
    const tree = syntaxTree(state),
      structure = state.field(headingStructureState);
    const images = state.field(editingImageField, false);
    const session = state.field(asyncMarkdownSession, false);
    const position = controller.getViewport(id);
    assert.equal(controller.getSnapshot().snapshot?.documentId === id, active);
    assert.equal(
      controller.getSnapshot().tabs.find((t) => t.documentId === id)?.revision,
      revision
    );
    assert.equal(state.field(rawText), text + draft(i));
    assert.equal(controller.isDirty(id), !!draft(i));
    assert.equal(e.revision, Number(!!draft(i)));
    assert.equal(undoDepth(state), Number(!!draft(i)));
    assert.equal(controller.getMode(id), source(i) ? "source" : "editing");
    assert.deepEqual(
      [state.selection.main.anchor, state.selection.main.head],
      [2, 4]
    );
    assert.deepEqual(position, {
      from: 2,
      offset: 4,
      ratio: 0.25,
      revision: e.revision,
    });
    assert.equal(foldedRanges(state).size, 1);
    assert.equal(state.field(editorFoldEntries).size, 1);
    assert.equal(!!state.facet(language), active);
    assert.equal(!!session, active);
    assert.equal(tree.length, active ? state.doc.length : 0);
    assert.equal(structure !== null, active);
    assert.equal(images?.base.size ?? 0, Number(active && !source(i)));
    assert.equal(images?.shown.size ?? 0, Number(active && !source(i)));
    if (active) {
      assert.equal(structure?.tree, tree);
      assert.equal(structure?.sections.length, 2);
      assert.equal(structure?.code.length, 1);
    } else inactiveChecks++;
    return {
      trees: Number(!!tree.length),
      treeAccountedBytes: tree.length
        ? estimateMarkdownTreeCost(tree).accountedBytes
        : 0,
      parseSessions: Number(!!session),
      headings: structure?.sections.length ?? 0,
      codeBlocks: structure?.code.length ?? 0,
      imageDecorations: images?.base.size ?? 0,
      shownImages: images?.shown.size ?? 0,
      folds: foldedRanges(state).size,
    };
  }
  function inventory(activeIndex: number) {
    const background = {
      trees: 0,
      treeAccountedBytes: 0,
      parseSessions: 0,
      headings: 0,
      codeBlocks: 0,
      imageDecorations: 0,
      shownImages: 0,
      folds: 0,
    };
    for (let i = 0; i < count; i++)
      if (i !== activeIndex) {
        const row = inspect(i, false);
        for (const key of Object.keys(row) as (keyof typeof row)[])
          background[key] += row[key];
      }
    return { active: inspect(activeIndex, true), background };
  }
  try {
    for (let i = 0; i < count; i++) {
      await controller.select();
      if (i) inspect(i - 1, false);
      const id = docs[i].documentId;
      const state = editor(i).state;
      assert(
        controller.updateEditor(
          id,
          state.update({
            ...(draft(i)
              ? {
                  changes: { from: state.doc.length, insert: draft(i) },
                  userEvent: "input.type",
                }
              : {}),
            selection: { anchor: 2, head: 4 },
          })
        )
      );
      if (source(i)) assert(controller.toggleSourceMode());
      const revision = editor(i).revision;
      const viewport = controller.registerViewportCapture(id, () => ({
        from: 2,
        offset: 4,
        ratio: 0.25,
        revision,
      }));
      viewport.capture();
      viewport.release();
      populate(i, true);
      inspect(i, true);
    }
    const afterOpen = inventory(count - 1);
    for (let i = count - 2; i >= 0; i--) {
      inspect(i, false);
      controller.activateTab(docs[i].documentId);
      inspect(i + 1, false);
      const resumed = editor(i).state;
      assert.equal(resumed.field(headingStructureState), null);
      assert.equal(resumed.field(editingImageField, false)?.base.size ?? 0, 0);
      populate(i, false);
      inspect(i, true);
    }
    const afterReturn = inventory(0);
    let undos = 0;
    for (const [i, { documentId: id, text }] of docs.entries()) {
      controller.activateTab(id);
      assert.equal(controller.getSnapshot().snapshot?.documentId, id);
      if (draft(i)) {
        assert(controller.runHistory("undo"));
        assert.equal(editor(i).revision, 2);
        undos++;
      }
      assert.equal(editor(i).state.field(rawText), text);
      assert.equal(controller.isDirty(id), false);
      await controller.closeTab(id);
      assert.equal(controller.getEditor(id), undefined);
    }
    assert.equal(controller.getSnapshot().tabs.length, 0);
    assert.equal(opened, count);
    return {
      count,
      builds,
      imagesBuilt,
      inactiveChecks,
      undos,
      afterOpen,
      afterReturn,
    };
  } finally {
    controller.dispose();
  }
}

const version: unknown = JSON.parse(
  readFileSync(
    join(dirname(process.execPath), "../Resources/version.json"),
    "utf8"
  )
);
assert(
  version &&
    typeof version === "object" &&
    "version" in version &&
    "hash" in version
);
const profiles = [];
for (const count of [1, 5, 20, 50]) profiles.push(await measure(count));
console.info(
  JSON.stringify(
    {
      version: version.version,
      build: version.hash,
      bun: Bun.version,
      profiles,
    },
    null,
    2
  )
);
