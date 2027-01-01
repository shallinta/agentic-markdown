import assert from "node:assert/strict";

import { undo } from "../../apps/desktop/node_modules/@codemirror/commands/dist/index.js";
import { Transaction } from "../../apps/desktop/node_modules/@codemirror/state/dist/index.js";
import {
  pauseEditorParser,
  resumeEditorParser,
} from "../../apps/desktop/src/client/editor-mode";
import { rawText } from "../../apps/desktop/src/client/raw-buffer";

import {
  build,
  fixture,
  measure,
  ready,
  unchanged,
  treeLimit,
  totalLimit,
  imageLimit,
  type Item,
} from "./fixtures";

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
console.info(
  JSON.stringify({ ...build, treeLimit, totalLimit, cases }, null, 2)
);
