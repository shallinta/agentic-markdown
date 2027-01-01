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
} from "../f039y/fixtures";

// A test variable, not an application setting. Both axes must have headroom.
const gap = 16 * 1024;
type Policy = "single" | "hysteresis" | "demand";
interface Frame {
  tree: number;
  total: number;
  role: Item["role"];
}
function keep(policy: Policy, resident: boolean, { tree, total, role }: Frame) {
  if (role !== "background") return true;
  if (!resident && policy === "demand") return false;
  const reserve = !resident && policy === "hysteresis" ? gap : 0;
  return tree <= treeLimit - reserve && total <= totalLimit - reserve;
}

const visible = fixture("v", 5, 0, "visible");
const active = fixture("a", 5, 0, "active");
const editing = fixture("h", 1650, 1, "background", true);
const source = fixture("s", 1650, 1, "background", true);

// The original cached state stays in the harness as a cost oracle only.
// Paused copies must actually rebuild their syntax tree and structure index.
function replay(item: Item, policy: Policy, frames: Frame[], expected: string) {
  let state = item.state;
  let resident = true,
    pauses = 0,
    rebuilds = 0,
    foregroundRebuilds = 0,
    trace = "";
  const initial = measure([item], 0);
  for (const frame of frames) {
    const target = keep(policy, resident, frame);
    if (target !== resident) {
      state = state.update({
        effects: target ? resumeEditorParser(state) : pauseEditorParser(true),
        annotations: Transaction.addToHistory.of(false),
      }).state;
      if (target) {
        state = ready(state);
        rebuilds++;
        if (frame.role !== "background") foregroundRebuilds++;
      } else pauses++;
      resident = target;
    }
    unchanged(item.state, state);
    const cost = measure([{ ...item, state }], 0);
    assert.deepEqual(
      cost,
      resident ? initial : { tree: 0, index: 0, total: 0 }
    );
    trace += resident ? "1" : "0";
  }
  assert.equal(trace, expected);
  let text = "";
  assert(
    undo({
      state,
      dispatch: (tr) => {
        text = tr.state.field(rawText);
      },
    })
  );
  assert.equal(text, item.state.field(rawText).slice(0, -2));
  return { trace, pauses, rebuilds, foregroundRebuilds };
}

// Use signed byte deltas relative to each upper limit. Additional protected tree
// bytes also count against the combined limit. Images never exceed their pool.
function point(
  treeDelta: number,
  totalDelta: number,
  role: Item["role"] = "background"
): Frame {
  const measured = measure([active, visible, editing], 0);
  const extraTree = treeLimit + treeDelta - measured.tree;
  const images = totalLimit + totalDelta - measured.total - extraTree;
  assert(extraTree >= 0 && images >= 0 && images <= imageLimit);
  return {
    tree: measured.tree + extraTree,
    total: measured.total + extraTree + images,
    role,
  };
}
assert.deepEqual(measure([source], 0), measure([editing], 0));
const wave = [0, 1, 0, -1, 1, 0, -1, 1, -gap + 1, -gap, -gap, 0, 1];
function compare(item: Item, frames: Frame[]) {
  return {
    single: replay(item, "single", frames, "1011011011110"),
    hysteresis: replay(item, "hysteresis", frames, "1000000001110"),
    demand: replay(item, "demand", frames, "1000000000000"),
  };
}
const tree = compare(
  editing,
  wave.map((d) => point(d, -gap))
);
const total = compare(
  source,
  wave.map((d) => point(-gap, d))
);
const both = replay(
  editing,
  "hysteresis",
  [
    point(1, 1),
    point(-gap, -gap + 1),
    point(-gap + 1, -gap),
    point(-gap, -gap),
    point(0, 0),
    point(0, 1),
    point(1, 1, "visible"),
    point(1, 1, "visible"),
    point(1, 1),
    point(1, 1, "active"),
    point(1, 1, "active"),
    point(0, 0),
  ],
  "000110110111"
);

// A wider excursion can cross both lines repeatedly. Observe this separately
// from the near-limit wave and from explicit foreground demand.
const wide = [1, -gap, 1, -gap, 1, -gap].map((d) => point(-gap, d));
wide.push(point(1, 1, "visible"), point(1, 1, "active"));
const crossing = {
  hysteresis: replay(source, "hysteresis", wide, "01010111"),
  demand: replay(source, "demand", wide, "00000011"),
};
// Compare the cost paid on focus after the pressure has actually subsided.
const focus = [
  point(1, 1),
  point(-gap, -gap),
  point(-gap, -gap, "active"),
  point(-gap, -gap, "active"),
  point(0, 0),
];
const refocus = {
  hysteresis: replay(editing, "hysteresis", focus, "01111"),
  demand: replay(editing, "demand", focus, "00111"),
};
assert.equal(refocus.hysteresis.foregroundRebuilds, 0);
assert.equal(refocus.demand.foregroundRebuilds, 1);
assert.equal(both.foregroundRebuilds, 2);
assert.equal(crossing.demand.foregroundRebuilds, 1);
assert.equal(crossing.hysteresis.foregroundRebuilds, 0);
console.info(
  JSON.stringify(
    {
      ...build,
      treeLimit,
      totalLimit,
      gap,
      baseline: measure([active, visible, editing], 0),
      wave,
      tree,
      total,
      both,
      crossing,
      refocus,
    },
    null,
    2
  )
);
