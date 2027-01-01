import type { Text } from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";

import { FENCE_LIMIT } from "./fence-protocol";

export interface QuotedFence {
  from: number;
  to: number;
  units: number;
  // Pairs of source offsets relative to from. Exclude prefixes and LF.
  lines: Uint16Array;
}

// Only direct, unindented blockquotes. Check the actual parser nodes as well
// as the original line boundaries. A partial tree can end with CodeText.
export function quotedFence(
  doc: Text,
  fence: SyntaxNode
): QuotedFence | undefined {
  const parent = fence.parent;
  if (
    fence.name !== "FencedCode" ||
    parent?.name !== "Blockquote" ||
    parent.parent?.name !== "Document"
  )
    return;
  const open = doc.lineAt(fence.from);
  const close = fence.lastChild;
  if (
    fence.from - open.from > 2 ||
    !/^> ?$/.test(doc.sliceString(open.from, fence.from)) ||
    close?.name !== "CodeMark" ||
    close.from <= open.to
  )
    return;
  const from = open.to + 1;
  const end = doc.lineAt(close.from);
  const to = end.from - 1;
  // At most two prefix units per row and one more row than LFs.
  if (
    to <= from ||
    to - from > 3 * FENCE_LIMIT.single + 2 ||
    close.from - end.from > 2 ||
    !/^> ?$/.test(doc.sliceString(end.from, close.from))
  )
    return;
  const cursor = fence.cursor();
  const advance = (name: string) =>
    cursor.nextSibling() && cursor.name === name;
  if (
    !cursor.firstChild() ||
    cursor.name !== "CodeMark" ||
    !advance("CodeInfo")
  )
    return;
  const lines: number[] = [];
  let units = 0;
  for (let at = from; at <= to;) {
    if (!advance("QuoteMark") || cursor.from !== at || cursor.to !== at + 1)
      return;
    const line = doc.lineAt(at);
    const prefix = doc.sliceString(at + 1, Math.min(line.to, at + 2));
    if (prefix === "\t") return;
    const start = at + (prefix === " " ? 2 : 1);
    const next = Math.min(line.to + 1, to);
    // A final blank row has no CodeText. The preceding LF belongs to
    // the previous row, while the separator before the closer is omitted.
    if (
      start < next &&
      (!advance("CodeText") || cursor.from !== start || cursor.to !== next)
    )
      return;
    units += next - start;
    if (units > FENCE_LIMIT.single) return;
    lines.push(start - from, line.to - from);
    at = line.to + 1;
  }
  if (
    !units ||
    !advance("QuoteMark") ||
    cursor.from !== end.from ||
    !advance("CodeMark") ||
    cursor.from !== close.from
  )
    return;
  return { from, to, units, lines: Uint16Array.from(lines) };
}

export function quotedText(doc: Text, body: QuotedFence) {
  const raw = doc.sliceString(body.from, body.to);
  const values: string[] = [];
  for (let i = 0; i < body.lines.length; i += 2)
    values.push(raw.slice(body.lines[i], body.lines[i + 1]));
  return values.join("\n");
}

// Input rows have already passed the wire and dense-line checks. A single
// multiline token may produce several marks, never one over a quote prefix.
export function quotedSpans({ lines }: QuotedFence, row: Uint16Array) {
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
  return Uint16Array.from(fields);
}
