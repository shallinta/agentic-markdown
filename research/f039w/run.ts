import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { undoDepth } from "../../apps/desktop/node_modules/@codemirror/commands/dist/index.js";
import {
  ensureSyntaxTree,
  foldedRanges,
} from "../../apps/desktop/node_modules/@codemirror/language/dist/index.js";
import type { EditorState } from "../../apps/desktop/node_modules/@codemirror/state/dist/index.js";
import { createDualActiveEditorLab } from "../../apps/desktop/src/client/dual-readonly-editor-lab";
import { sampleEditorCaches } from "../../apps/desktop/src/client/editor-cache-snapshot";
import { prepareEditorViewState } from "../../apps/desktop/src/client/editor-view-sync";
import { headingToggleTransaction } from "../../apps/desktop/src/client/heading-folding";
import {
  headingStructureState,
  headingStructureSteps,
  headingStructureReady,
  type HeadingStructure,
} from "../../apps/desktop/src/client/heading-structure";
import { measureMarkdownTrees } from "../../apps/desktop/src/client/markdown-tree-inventory";
import { rawText } from "../../apps/desktop/src/client/raw-buffer";
import { createSharedEditingImageBudget } from "../../apps/desktop/src/client/shared-editing-image-budget";

// Same logical costs as markdown-cache-cost. Exclude doc and tree references.
// Language text is charged per unique entry, regardless of engine interning.
function indexCounter() {
  const seen = new Set<object>();
  function charge(key: object, bytes: number) {
    if (seen.has(key)) return 0;
    seen.add(key);
    return bytes;
  }
  return (index: HeadingStructure) => {
    let bytes = charge(index, 64);
    if (index.frontmatter) bytes += charge(index.frontmatter, 64);
    for (const list of [index.sections, index.code]) {
      bytes += charge(list, 24 + 8 * list.length);
      for (const entry of list)
        bytes += charge(
          entry,
          64 + ("languageLabel" in entry ? 2 * entry.languageLabel.length : 0)
        );
    }
    return bytes;
  };
}

type Role = "active" | "visible" | "background";
type Pool = ReturnType<typeof createSharedEditingImageBudget>;
function measure(
  states: Map<string, { state: EditorState }>,
  role: (id: string) => Role,
  pool: Pool
) {
  const trees = measureMarkdownTrees(states, role);
  const sample = sampleEditorCaches(
    { measureMarkdownTrees: () => trees },
    pool
  );
  const charge = indexCounter();
  const indexes = { active: 0, visible: 0, background: 0 };
  for (const group of ["active", "visible", "background"] as const) {
    for (const [id, { state }] of states) {
      if (role(id) !== group) continue;
      const index = state.field(headingStructureState, false);
      if (index) indexes[group] += charge(index);
    }
  }
  const imageBytes = sample.retainedImageBytes + sample.presentationBytes;
  const protectedBytes =
    sample.visibleTreeBytes + imageBytes + indexes.active + indexes.visible;
  const candidateBytes = sample.backgroundTreeBytes + indexes.background;
  // F-039x includes these costs in the application snapshot. Keep the
  // independent estimate above as a check without adding the indexes twice.
  assert.deepEqual(trees.indexBytesByRole, indexes);
  assert.equal(protectedBytes, sample.protectedBytes);
  assert.equal(candidateBytes, sample.backgroundOnlyBytes);
  assert.equal(protectedBytes + candidateBytes, sample.accountedBytes);
  return {
    trees: {
      active: trees.byRole.active.accountedBytes,
      visible: trees.byRole.visible.accountedBytes,
      background: sample.backgroundTreeBytes,
    },
    indexes,
    imageBytes,
    protectedBytes,
    candidateBytes,
    reserved: sample.reservedImageBytes,
    inflight: sample.inflightLimitBytes,
  };
}

const { controller: c, documents, dispose } = await createDualActiveEditorLab();
const [a, b] = documents.map((d) => d.documentId);
const pool = createSharedEditingImageBudget(undefined, () => () => undefined);
const views = new Map<string, { release(): void }>();
const state = (id: string) => c.getEditor(id)!.state;
const prefix = (id: string) =>
  "---\nname: demo\n---\n\n" + (id === b ? "## 额外章节\n\n正文\n\n" : "");
const position = { from: 2, offset: 4, ratio: 0.25, revision: 1 };
function focus(id: string) {
  c.activateTab(id);
  assert.equal(c.getSnapshot().snapshot?.documentId, id);
  for (const key of new Set([...views.keys(), id])) {
    assert(
      prepareEditorViewState(
        {
          getEditor: c.getEditor,
          updateEditor: c.updateEditor,
          canWrite: () => key === id,
        },
        key
      )
    );
  }
}
function attach(id: string) {
  focus(id);
  const view = c.registerVisibleImageView(id);
  assert(view);
  views.set(id, view);
  const before = state(id);
  assert(
    c.updateEditor(
      id,
      before.update({
        changes: { from: 0, insert: prefix(id) },
        selection: { anchor: 2, head: 4 },
        userEvent: "input.type",
      })
    )
  );
  const current = state(id);
  assert(ensureSyntaxTree(current, current.doc.length, 5000));
  assert(c.updateEditor(id, current.update({})));
  const ready = state(id);
  const steps = headingStructureSteps(ready);
  let result = steps.next();
  while (!result.done) result = steps.next();
  const index = result.value;
  assert(index.frontmatter);
  assert.equal(index.sections.length, id === b ? 42 : 41);
  assert.equal(index.code.length, 40);
  assert(index.code.every((section) => section.languageLabel === "text"));
  assert(
    c.updateEditor(
      id,
      ready.update({ effects: headingStructureReady.of(index) })
    )
  );
  const fold = headingToggleTransaction(state(id), index.sections[0]);
  assert(fold && c.updateEditor(id, fold));
  const capture = c.registerViewportCapture(id, () => position);
  capture.capture();
  capture.release();
}
function detach(id: string) {
  views.get(id)!.release();
  views.delete(id);
}
function sample() {
  const before = c.getSnapshot();
  const active = before.snapshot?.documentId;
  const states = new Map(
    before.tabs.map(({ documentId: id }) => [id, { state: state(id) }])
  );
  const role = (id: string) =>
    id === active ? "active" : views.has(id) ? "visible" : "background";
  assert.deepEqual(
    measureMarkdownTrees(states, role),
    c.measureMarkdownTrees()
  );
  const row = measure(states, role, pool);
  assert.equal(row.candidateBytes, 0);
  assert.equal(c.getSnapshot(), before);
  for (const [id, entry] of states) {
    assert.equal(state(id), entry.state);
    assert.equal(c.getEditor(id)!.revision, 1);
    assert.equal(c.getMode(id), "editing");
    assert.equal(
      entry.state.field(rawText),
      prefix(id) + documents.find((d) => d.documentId === id)!.text
    );
    assert.equal(undoDepth(entry.state), 1);
    assert.deepEqual(c.getViewport(id), position);
    assert.deepEqual(
      [entry.state.selection.main.anchor, entry.state.selection.main.head],
      [2, 4]
    );
    assert.equal(foldedRanges(entry.state).size, 1);
  }
  return row;
}
const scope = pool.attach(documents[0].handle, (r) =>
  Promise.resolve({
    ok: true,
    protocolVersion: 1,
    requestId: r.requestId,
    mime: "image/png",
    data: "AAAA",
    width: 2,
    height: 3,
    identity: "a".repeat(64),
  })
);
try {
  attach(a);
  attach(b);
  const both = sample();
  const expectedIndex = 64 + 64 + 2 * 24 + 81 * (8 + 64) + 40 * 8;
  const largerIndex = expectedIndex + 8 + 64;
  assert.deepEqual(both.indexes, {
    active: largerIndex,
    visible: expectedIndex,
    background: 0,
  });
  assert(both.trees.active > both.trees.visible && both.trees.visible > 0);
  // Deliberately retain two trees under additional aliases in a separate map.
  const copies = new Map([
    ["alias", { state: state(a) }],
    [b, { state: state(b) }],
    [a, { state: state(a) }],
  ]);
  const shared = measure(
    copies,
    (id) => (id === a ? "visible" : "background"),
    pool
  );
  assert.equal(shared.protectedBytes, both.trees.visible + expectedIndex);
  assert.equal(shared.candidateBytes, both.trees.active + largerIndex);
  assert.deepEqual(
    measure(
      new Map([...copies].reverse()),
      (id) => (id === a ? "visible" : "background"),
      pool
    ),
    shared
  );
  copies.delete(a);
  const hidden = measure(copies, () => "background", pool);
  assert.equal(hidden.candidateBytes, both.protectedBytes);
  assert.equal(hidden.protectedBytes, 0);
  copies.clear();
  const left = scope.acquire("a.png", () => undefined)!;
  const right = scope.acquire("%61.png", () => undefined)!;
  const loading = sample();
  assert(
    loading.inflight > 0 && loading.protectedBytes === both.protectedBytes
  );
  await Bun.sleep(0);
  const shown = sample();
  assert.equal(shown.imageBytes, 8 + 24 + 2 * 24);
  assert.equal(shown.protectedBytes, both.protectedBytes + 80);
  left.release();
  scope.beginEdit();
  right.release();
  const reserved = sample();
  assert.equal(reserved.reserved, 56);
  assert.equal(reserved.protectedBytes, both.protectedBytes);
  scope.dispose();
  detach(b);
  const compressed = sample();
  assert.deepEqual(compressed, both);
  focus(a);
  const single = sample();
  assert.equal(single.protectedBytes, both.trees.visible + expectedIndex);
  assert.equal(single.indexes.visible, 0);
  detach(a);
  for (const doc of documents) {
    focus(doc.documentId);
    assert(c.runHistory("undo"));
    assert.equal(state(doc.documentId).field(rawText), doc.text);
    assert(!c.isDirty(doc.documentId));
    await c.closeTab(doc.documentId);
  }
  assert.equal(c.getSnapshot().tabs.length, 0);
  const closed = sample();
  assert.equal(closed.protectedBytes + closed.reserved + closed.inflight, 0);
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
  const { version, hash } = metadata;
  console.info(
    JSON.stringify(
      {
        version,
        hash,
        controller: {
          both,
          loading,
          shown,
          reserved,
          compressed,
          single,
          closed,
        },
        synthetic: { shared, hidden },
      },
      null,
      2
    )
  );
} finally {
  scope.dispose();
  for (const id of views.keys()) detach(id);
  dispose();
}
