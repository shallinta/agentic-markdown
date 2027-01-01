import type { Text } from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";

import { FENCE_LIMIT } from "./fence-protocol";
import type { MappedFence } from "./mapped-fence";

// Only direct top-level items with an unambiguous space-only prefix.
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
  // A paragraph or another fence can precede this one. Read only the
  // owning item's marker, even when the item starts outside the viewport.
  const mark = item.firstChild;
  if (mark?.name !== "ListMark" || mark.to - mark.from > 10) return;
  const first = doc.lineAt(mark.from);
  if (mark.from - first.from > 3) return;
  // At most four separator spaces. Check the next character too so a
  // fifth space, tab or empty marker line cannot supply a false width.
  const prefix = /^ {0,3}(?:[-*+]|[0-9]{1,9}[.)]) {1,4}(?=[^ \t\r\n])/.exec(
    doc.sliceString(first.from, Math.min(first.to, mark.to + 5))
  );
  if (!prefix) return;
  const open = doc.lineAt(fence.from);
  const width = prefix[0].length;
  const openWidth = fence.from - open.from;
  const close = fence.lastChild;
  if (
    openWidth < width ||
    openWidth > width + 3 ||
    (first.from === open.from
      ? openWidth !== width
      : doc.sliceString(open.from, fence.from) !== " ".repeat(openWidth)) ||
    close?.name !== "CodeMark" ||
    close.from <= open.to
  )
    return;
  const end = doc.lineAt(close.from);
  const closeWidth = close.from - end.from;
  const from = open.to + 1;
  const to = end.from - 1;
  // At most one prefix per LF plus the first line's prefix.
  if (
    to <= from ||
    to - from > (openWidth + 1) * FENCE_LIMIT.single + openWidth ||
    closeWidth < width ||
    closeWidth > width + 3 ||
    doc.sliceString(end.from, close.from) !== " ".repeat(closeWidth)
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
    const prefixText = doc.sliceString(at, Math.min(at + openWidth, line.to));
    const content = prefixText.search(/[^ ]/);
    if (content >= 0 && (content < width || prefixText[content] === "\t"))
      return;
    // Lezer removes only the list indentation. The language parser also
    // needs up to the opener's extra spaces removed, never actual code.
    const start = Math.min(at + width, line.to);
    const next = Math.min(line.to + 1, to);
    // Lezer may join unindented blank lines to the preceding CodeText.
    // Check the entire covered range without letting it span indentation.
    if (covered > at && start !== at) return;
    if (covered <= at && start < next) {
      if (!advance("CodeText") || cursor.from !== start) return;
      covered = cursor.to;
    }
    if (start < next && covered < next) return;
    const code = at + (content < 0 ? prefixText.length : content);
    units += next - code;
    if (units > FENCE_LIMIT.single) return;
    lines.push(code - from, line.to - from);
    at = line.to + 1;
  }
  if (
    !units ||
    covered > to ||
    !advance("CodeMark") ||
    cursor.from !== close.from
  )
    return;
  return {
    from,
    to,
    units,
    lines:
      to - from > 0xffff ? Uint32Array.from(lines) : Uint16Array.from(lines),
  };
}
