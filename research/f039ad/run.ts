import assert from "node:assert/strict";

import { trimLabParsers } from "../../apps/desktop/src/client/parser-retention-lab";
import {
  build,
  fixture,
  measure,
  treeLimit,
  unchanged,
} from "../f039y/fixtures";

// Time the budget decision only. No real view, pausing or re-parsing here.
// Each trace rotates an identical pool of already complete, indexed parses.
const switches = 300;
const pairs = 8;
class Counts extends WeakMap<object, number> {
  hits = 0;
  misses = 0;
  override get(key: object) {
    const found = super.get(key);
    if (found === undefined) this.misses++;
    else this.hits++;
    return found;
  }
}
function run(count: number, headings: number) {
  const items = Array.from({ length: count }, (_, i) =>
    fixture(i === 0 ? "s" : String(i), headings, i, "background", true)
  );
  const editors = new Map(items.map(({ id, state }) => [id, { state }]));
  const bytes = items.reduce((sum, item) => sum + measure([item], 0).total, 0);
  assert(bytes <= treeLimit);
  const ids = [...editors.keys()];
  const orders = ids.map((_, i) =>
    Array.from({ length: count }, (_, j) => ids[(i + count - j) % count])
  );
  const routes = orders.map(
    ([active]) =>
      (id: string) =>
        id === active
  );
  const counts = new Counts();
  for (const budget of [bytes, bytes - 1, Math.floor(bytes / 2), 1]) {
    for (const [i, order] of orders.entries()) {
      const decide = (memo?: WeakMap<object, number>) => {
        const paused: string[] = [];
        const retained = trimLabParsers(
          editors,
          order,
          routes[i],
          budget,
          (id) => paused.push(id),
          memo
        );
        assert(!paused.includes(order[0]));
        if (budget === bytes) assert.equal(paused.length, 0);
        if (budget === bytes - 1) assert.deepEqual(paused, [order[count - 1]]);
        if (budget === 1) assert.equal(paused.length, count - 1);
        return { paused, retained };
      };
      assert.deepEqual(decide(counts), decide());
    }
  }
  assert.equal(counts.misses, count);
  const memo = new WeakMap<object, number>();
  const unexpected = () => {
    throw Error("unexpected eviction");
  };
  function batch(cache?: WeakMap<object, number>) {
    const start = performance.now();
    for (let i = 0; i < switches; i++) {
      const k = i % count;
      trimLabParsers(
        editors,
        orders[k],
        routes[k],
        treeLimit,
        unexpected,
        cache
      );
    }
    return Number((performance.now() - start).toFixed(3));
  }
  batch();
  batch(memo);
  const fresh: number[] = [],
    reused: number[] = [];
  for (let n = 0; n < pairs; n++) {
    if (n % 2 === 0) fresh.push(batch());
    reused.push(batch(memo));
    if (n % 2 === 1) fresh.push(batch());
  }
  for (const item of items) {
    const after = editors.get(item.id)!.state;
    assert.equal(after, item.state);
    unchanged(item.state, after);
  }
  function stats(ms: number[]) {
    const sorted = [...ms].sort((a, b) => a - b);
    const mid = sorted.length / 2;
    return { ms, medianMs: (sorted[mid - 1] + sorted[mid]) / 2 };
  }
  return {
    count,
    headings,
    bytes,
    decisions: orders.length * 4,
    hits: counts.hits,
    misses: counts.misses,
    fresh: stats(fresh),
    reused: stats(reused),
  };
}
console.info(
  JSON.stringify(
    { ...build, switches, pairs, cases: [run(3, 2), run(3, 240), run(50, 12)] },
    null,
    2
  )
);
