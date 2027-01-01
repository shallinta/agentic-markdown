import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import { undoDepth } from "../../apps/desktop/node_modules/@codemirror/commands/dist/index.js";
import {
  ensureSyntaxTree,
  foldedRanges,
  syntaxTree,
} from "../../apps/desktop/node_modules/@codemirror/language/dist/index.js";
import { type EditorState } from "../../apps/desktop/node_modules/@codemirror/state/dist/index.js";
import {
  getEditorMode,
  switchEditorMode,
} from "../../apps/desktop/src/client/editor-mode";
import { headingToggleTransaction } from "../../apps/desktop/src/client/heading-folding";
import {
  headingStructureReady,
  headingStructureSteps,
  headingStructureState,
} from "../../apps/desktop/src/client/heading-structure";
import { MARKDOWN_DERIVED_TOTAL_BUDGET as treeLimit } from "../../apps/desktop/src/client/markdown-cache-cost";
import { measureMarkdownTrees } from "../../apps/desktop/src/client/markdown-tree-inventory";
import {
  createRawEditorState,
  rawText,
} from "../../apps/desktop/src/client/raw-buffer";
import { MAX_IMAGE_CACHE_BYTES as imageLimit } from "../../apps/desktop/src/shared/local-images";

export { treeLimit, imageLimit };
export const totalLimit = treeLimit + imageLimit;
export interface Item {
  id: string;
  state: EditorState;
  role: "active" | "visible" | "background";
  last: number;
}
export function ready(s: EditorState) {
  assert(ensureSyntaxTree(s, s.doc.length, 5000));
  s = s.update({}).state;
  assert.equal(syntaxTree(s).length, s.doc.length);
  const steps = headingStructureSteps(s);
  let next = steps.next();
  while (!next.done) next = steps.next();
  assert(next.value && next.value.sections.length >= 2);
  s = s.update({ effects: headingStructureReady.of(next.value) }).state;
  assert(s.field(headingStructureState));
  return s;
}

export function fixture(
  id: string,
  n: number,
  last = 0,
  role: Item["role"] = "background",
  headings = false
): Item {
  const body = headings
    ? "# 标题\n\n段落\n\n"
    : "**bold** [link](local.md) &amp; ".repeat(4) + "\n\n";
  let s = createRawEditorState(
    "# 文档\n\n" + body.repeat(n) + "# 尾部\n\n末段\n"
  );
  if (id === "s") s = s.update({ effects: switchEditorMode("source") }).state;
  s = ready(
    s.update({
      changes: { from: s.doc.length, insert: "草稿" },
      selection: { anchor: 2, head: 4 },
      userEvent: "input.type",
    }).state
  );
  const fold = headingToggleTransaction(
    s,
    s.field(headingStructureState)!.sections[0]
  );
  assert(fold);
  assert.equal(foldedRanges(fold.state).size, 1);
  assert.equal(undoDepth(fold.state), 1);
  return { id, state: fold.state, role, last };
}

export function measure(items: Item[], images: number) {
  const states = new Map(items.map((x) => [x.id, x]));
  assert.equal(states.size, items.length);
  const m = measureMarkdownTrees(states, (id) => states.get(id)!.role);
  const tree = m.accountedBytes;
  const index = Object.values(m.indexBytesByRole).reduce((a, b) => a + b, 0);
  return { tree, index, total: tree + index + images };
}

export function unchanged(before: EditorState, after: EditorState) {
  assert.equal(before.doc, after.doc);
  assert.equal(before.field(rawText), after.field(rawText));
  assert.equal(getEditorMode(before), getEditorMode(after));
  assert(before.selection.eq(after.selection));
  assert.equal(undoDepth(after), 1);
  const a = foldedRanges(before).iter(),
    b = foldedRanges(after).iter();
  assert.equal(foldedRanges(after).size, 1);
  assert.deepEqual([a.from, a.to], [b.from, b.to]);
}

const meta: unknown = JSON.parse(
  readFileSync(
    join(dirname(process.execPath), "../Resources/version.json"),
    "utf8"
  )
);
assert(
  meta &&
    typeof meta === "object" &&
    "version" in meta &&
    typeof meta.version === "string" &&
    "hash" in meta &&
    typeof meta.hash === "string"
);
export const build = { version: meta.version, hash: meta.hash };
