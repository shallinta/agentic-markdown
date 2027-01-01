import type { FenceRows } from "./fence-protocol";

export const fenceTokens = {
  keyword: ["keyword", "operator", "meta"],
  value: ["number", "atom", "bool", "literal"],
  string: ["string", "string2"],
  name: [
    "definition",
    "propertyName",
    "labelName",
    "className",
    "typeName",
    "namespace",
  ],
  comment: ["comment"],
} as const;
// Count spans intersecting line content, including a comment
// continued from a previous line. LF itself has no visible content.
const LINE_MARK_LIMIT = 256;
export function boundedFenceRows(
  texts: readonly string[],
  rows: FenceRows,
  scope: "bounded" | "lines" = "bounded"
) {
  let limited = 0;
  const accepted = rows.map((row, index) => {
    if (!row || row.length <= 3 * LINE_MARK_LIMIT) return row;
    const text = texts[index];
    let first = 0;
    let kept: number[] | undefined;
    let next = 0;
    let resume = 0;
    for (let start = 0; start < text.length;) {
      const lf = text.indexOf("\n", start);
      const end = lf === -1 ? text.length : lf;
      while (first < row.length && row[first + 1] <= start) first += 3;
      // Ordered, nonoverlapping triples: mark 257 would exceed the cap.
      const extra = first + 3 * LINE_MARK_LIMIT;
      if (extra < row.length && row[extra] < end) {
        limited++;
        if (scope === "bounded") return null;
        kept ??= [];
        // Exclude the surrounding LFs too, so a continued comment never
        // paints into the skipped line. Preserve the original offsets.
        next = copyFenceSlice(row, kept, next, resume, start - 1);
        resume = end + 1;
      }
      start = end + 1;
    }
    if (!kept) return row;
    copyFenceSlice(row, kept, next, resume, text.length);
    return Uint16Array.from(kept);
  });
  return { rows: accepted, limited };
}

function copyFenceSlice(
  row: Uint16Array,
  kept: number[],
  cursor: number,
  from: number,
  to: number
) {
  while (cursor < row.length && row[cursor] < to) {
    const start = Math.max(from, row[cursor]);
    const end = Math.min(to, row[cursor + 1]);
    if (start < end) kept.push(start, end, row[cursor + 2]);
    if (row[cursor + 1] > to) break;
    cursor += 3;
  }
  return cursor;
}
