import type { Text } from "@codemirror/state";

export interface MappedFence {
  from: number;
  to: number;
  units: number;
  // Pairs of source offsets relative to from. Exclude prefixes and LF.
  lines: Uint16Array | Uint32Array;
}

export function mappedText(doc: Text, body: MappedFence) {
  const raw = doc.sliceString(body.from, body.to);
  const values: string[] = [];
  for (let i = 0; i < body.lines.length; i += 2)
    values.push(raw.slice(body.lines[i], body.lines[i + 1]));
  return values.join("\n");
}

// Input rows have already passed the wire and dense-line checks. A single
// multiline token may produce several marks, never one over a container prefix.
export function mappedSpans({ lines }: MappedFence, row: Uint16Array) {
  const fields: number[] = [];
  let at = 0,
    token = 0;
  for (let i = 0; i < lines.length && token < row.length; i += 2) {
    const start = lines[i];
    const end = at + lines[i + 1] - start;
    while (token < row.length && row[token] < end) {
      const left = Math.max(at, row[token]);
      const right = Math.min(end, row[token + 1]);
      if (left < right)
        fields.push(start + left - at, start + right - at, row[token + 2]);
      if (row[token + 1] > end) break;
      token += 3;
    }
    at = end + 1;
  }
  // Only local source positions can exceed 16 bits. The worker still
  // operates on the compact, decoded code and uses its original format.
  return lines instanceof Uint32Array
    ? Uint32Array.from(fields)
    : Uint16Array.from(fields);
}
