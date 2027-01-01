import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";

import {
  undo,
  undoDepth,
} from "../../apps/desktop/node_modules/@codemirror/commands/dist/index.js";
import {
  ensureSyntaxTree,
  foldedRanges,
  syntaxTree,
} from "../../apps/desktop/node_modules/@codemirror/language/dist/index.js";
import {
  Transaction,
  type EditorState,
} from "../../apps/desktop/node_modules/@codemirror/state/dist/index.js";
import {
  getEditorMode,
  pauseEditorParser,
  resumeEditorParser,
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

const totalLimit = treeLimit + imageLimit;
interface Item {
  id: string;
  state: EditorState;
  role: "active" | "visible" | "background";
  last: number;
}
function ready(s: EditorState) {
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

function fixture(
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

function measure(items: Item[], images: number) {
  const states = new Map(items.map((x) => [x.id, x]));
  assert.equal(states.size, items.length);
  const m = measureMarkdownTrees(states, (id) => states.get(id)!.role);
  const tree = m.accountedBytes;
  const index = Object.values(m.indexBytesByRole).reduce((a, b) => a + b, 0);
  return { tree, index, total: tree + index + images };
}

// This is a reference experiment. Repeated whole-set walks do not belong on input.
function plan(items: Item[], images: number) {
  assert(Number.isSafeInteger(images) && images >= 0 && images <= imageLimit);
  const keep = items.filter((x) => x.role !== "background");
  const pinned = measure(keep, images);
  const candidates = items
    .filter((x) => x.role === "background")
    .sort(
      (a, b) =>
        b.last - a.last ||
        b.state.doc.length - a.state.doc.length ||
        (a.id === b.id ? 0 : a.id < b.id ? -1 : 1)
    );
  const drop: Item[] = [];
  for (const item of candidates) {
    const next = measure([...keep, item], images);
    if (
      next.tree <= Math.max(treeLimit, pinned.tree) &&
      next.total <= Math.max(totalLimit, pinned.total)
    )
      keep.push(item);
    else drop.unshift(item);
  }
  return drop.map((x) => x.id);
}

function unchanged(before: EditorState, after: EditorState) {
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

function check(
  items: Item[],
  priority: string[],
  expected: string[],
  images = 0
) {
  const before = measure(items, images);
  const protectedItems = items.filter((x) => x.role !== "background");
  const pinned = measure(protectedItems, images);
  assert.deepEqual(
    priority.slice().sort(),
    items
      .filter((x) => x.role === "background")
      .map((x) => x.id)
      .sort()
  );
  const order = plan(items, images);
  assert.deepEqual(order, expected);
  assert.deepEqual(plan(items.slice().reverse(), images), order);
  // Independently specified retention priority, most important bit first.
  // Enumerate all subsets and compare to the largest feasible bit mask.
  let best = -1;
  for (let mask = 0; mask < 2 ** priority.length; mask++) {
    const subset = items.filter(
      (x) =>
        x.role !== "background" ||
        mask & (1 << (priority.length - 1 - priority.indexOf(x.id)))
    );
    const cost = measure(subset, images);
    if (
      cost.tree - pinned.tree <= Math.max(0, treeLimit - pinned.tree) &&
      cost.total - pinned.total <= Math.max(0, totalLimit - pinned.total)
    )
      best = mask;
  }
  assert.equal(
    priority.reduce((bits, id) => bits * 2 + Number(!order.includes(id)), 0),
    best
  );
  let current = items;
  const released = order.map((id) => {
    const item = items.find((x) => x.id === id)!;
    const prior = measure(current, images);
    const paused = item.state.update({
      effects: pauseEditorParser(true),
      annotations: Transaction.addToHistory.of(false),
    }).state;
    unchanged(item.state, paused);
    assert.equal(measure([{ ...item, state: paused }], 0).total, 0);
    current = current.map((x) => (x === item ? { ...item, state: paused } : x));
    const next = measure(current, images);
    const restored = ready(
      paused.update({ effects: resumeEditorParser(paused) }).state
    );
    unchanged(item.state, restored);
    let text = "";
    assert(
      undo({
        state: restored,
        dispatch: (tr) => {
          text = tr.state.field(rawText);
        },
      })
    );
    assert.equal(text, item.state.field(rawText).slice(0, -2));
    return prior.total - next.total;
  });
  const after = measure(current, images);
  const retained = items.filter((x) => !order.includes(x.id));
  for (const x of retained) assert(current.includes(x));
  assert.deepEqual(after, measure(retained, images));
  assert.equal(
    before.total - after.total,
    released.reduce((a, b) => a + b, 0)
  );
  return { images, before, order, released, after };
}

const active = fixture("active", 80, 0, "active"),
  visible = fixture("visible", 80, 0, "visible");
const pinned = [active, visible];
const small = fixture("s", 300, 1),
  medium = fixture("m", 550, 2),
  large = fixture("l", 900, 3);
const older = { ...large, last: 1 };
const overlap = { ...medium, id: "copy", last: 1 };
const giant = fixture("g", 1650, 5);
const headings = fixture("h", 1650, 4, "background", true);
const boundary = [
  headings,
  fixture("a", 5, 0, "active"),
  fixture("v", 5, 0, "visible"),
];
const edge = totalLimit - measure(boundary, 0).total;
assert(measure(boundary, 0).tree < treeLimit && edge < imageLimit);
const cases = {
  noPressure: check([...pinned, small, medium], ["m", "s"], []),
  recent: check([...pinned, medium, older], ["m", "l"], ["l"]),
  costTieBreak: check(
    [...pinned, medium, { ...large, last: 2 }],
    ["l", "m"],
    ["m"]
  ),
  stable: check([...pinned, large, fixture("b", 900, 3)], ["b", "l"], ["l"]),
  skipOversize: check([...pinned, giant, small], ["g", "s"], ["g"]),
  shared: check(
    [...pinned, medium, overlap, large, small],
    ["l", "m", "copy", "s"],
    ["copy", "m"]
  ),
  exact: check(boundary, ["h"], [], edge),
  oneOver: check(boundary, ["h"], ["h"], edge + 1),
  pinnedOver: check(
    [{ ...giant, role: "active" }, visible, { ...giant, id: "alias" }, small],
    ["alias", "s"],
    ["s"],
    imageLimit
  ),
};
assert.equal(cases.shared.released[0], 0);
assert.equal(cases.shared.released[1], measure([medium], 0).total);
assert(
  cases.pinnedOver.after.tree > treeLimit &&
    cases.pinnedOver.after.total > totalLimit
);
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
console.info(
  JSON.stringify(
    { version: meta.version, hash: meta.hash, treeLimit, totalLimit, cases },
    null,
    2
  )
);
