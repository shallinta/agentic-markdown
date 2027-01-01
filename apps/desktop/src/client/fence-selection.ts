import { FENCE_LIMIT } from "./fence-protocol";

// Preserve every short block the old document-order pass could admit.
// Two longer blocks cannot fit together. Remember just the cheapest one
// and where it belongs among the selected blocks (first wins ties).
export function fenceSelection<T>(items: T[]) {
  let remaining = FENCE_LIMIT.total;
  let spare: { item: T; index: number; units: number } | undefined;
  const full = () => !remaining || items.length === FENCE_LIMIT.blocks;
  return {
    full,
    add(item: T, units: number) {
      if (units > remaining || units > FENCE_LIMIT.single || full()) return;
      if (units > FENCE_LIMIT.short) {
        if (!spare || units < spare.units)
          spare = { item, index: items.length, units };
        return;
      }
      items.push(item);
      remaining -= units;
    },
    finish() {
      if (spare && spare.units <= remaining && !full())
        items.splice(spare.index, 0, spare.item);
      spare = undefined;
    },
  };
}
