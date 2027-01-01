import type { Text } from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";

import { FENCE_LIMIT } from "./fence-protocol";
import type { MappedFence } from "./mapped-fence";

// Restrict the opener to a direct top-level item and one separating space.
// This gives us a known continuation width without expanding tabs.
export function listFence(
  doc: Text,
  fence: SyntaxNode
): MappedFence | undefined {
  const item = fence.parent;
  const list = item?.parent;
  if (
    fence.name !== "FencedCode" ||
    item?.name !== "ListItem" ||
    (list?.name !== "BulletList" && list?.name !== "OrderedList") ||
    list.parent?.name !== "Document"
  )
    return;
  const mark = fence.prevSibling;
  const open = doc.lineAt(fence.from);
  const width = fence.from - open.from;
  const close = fence.lastChild;
  if (
    mark?.name !== "ListMark" ||
    mark.from !== open.from ||
    mark.to + 1 !== fence.from ||
    width > 11 ||
    !/^(?:[-*+]|[0-9]{1,9}[.)]) $/.test(
      doc.sliceString(open.from, fence.from)
    ) ||
    close?.name !== "CodeMark" ||
    close.from <= open.to
  )
    return;
  const end = doc.lineAt(close.from);
  const from = open.to + 1;
  const to = end.from - 1;
  // At 4096 units and 11 columns the largest relative offset is 49163.
  if (
    to <= from ||
    to - from > Math.min(0xffff, (width + 1) * FENCE_LIMIT.single + width) ||
    close.from - end.from !== width ||
    doc.sliceString(end.from, close.from) !== " ".repeat(width)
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
  let covered = from;
  for (let at = from; at <= to;) {
    const line = doc.lineAt(at);
    const start = Math.min(at + width, line.to);
    if (/[^ ]/.test(doc.sliceString(at, start))) return;
    const next = Math.min(line.to + 1, to);
    // Lezer may join unindented blank lines to the preceding CodeText.
    // Check the entire covered range without letting it span indentation.
    if (covered > at && start !== at) return;
    if (covered <= at && start < next) {
      if (!advance("CodeText") || cursor.from !== start) return;
      covered = cursor.to;
    }
    if (start < next && covered < next) return;
    units += next - start;
    if (units > FENCE_LIMIT.single) return;
    lines.push(start - from, line.to - from);
    at = line.to + 1;
  }
  if (
    !units ||
    covered > to ||
    !advance("CodeMark") ||
    cursor.from !== close.from
  )
    return;
  return { from, to, units, lines: Uint16Array.from(lines) };
}
