import type { Text } from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";

import { FENCE_LIMIT } from "./fence-protocol";
import type { MappedFence } from "./mapped-fence";

const maxPrefix = 20;

// Walk only the owning items. Each nested marker needs at least two
// characters, even when several markers share the opening line.
export function listPrefix(
  doc: Text,
  item: SyntaxNode | null,
  depth = 1
): { width: number; line: number; interruptLine: number } | undefined {
  if (depth > maxPrefix / 2 || item?.name !== "ListItem") return;
  const list = item.parent;
  if (list?.name !== "BulletList" && list?.name !== "OrderedList") return;
  const parent = list.parent;
  const outer =
    parent?.name === "Document"
      ? { width: 0, line: -1, interruptLine: -1 }
      : listPrefix(doc, parent, depth + 1);
  const mark = item.firstChild;
  if (!outer || mark?.name !== "ListMark" || mark.to - mark.from > 10) return;
  // Paragraph interruption applies to the entire chain of markers
  // on the first line, never to a later sibling's own number.
  const start = list.firstChild?.firstChild;
  if (start?.name !== "ListMark" || start.to - start.from > 10) return;
  const startRow = doc.lineAt(start.from);
  const startLine = startRow.number;
  const before = list.prevSibling;
  const interrupts =
    outer.interruptLine === startLine ||
    ((before?.name === "Paragraph" || before?.name === "LinkReference") &&
      startLine === doc.lineAt(before.to).number + 1);
  if (
    interrupts &&
    ((list.name === "OrderedList" &&
      !/^1[.)]$/.test(doc.sliceString(start.from, start.to))) ||
      !/^ {1,4}[^ \t\r\n]/.test(
        doc.sliceString(start.to, Math.min(startRow.to, start.to + 5))
      ))
  )
    return;

  const first = doc.lineAt(mark.from);
  const column = mark.from - first.from;
  if (
    column < outer.width ||
    column > outer.width + 3 ||
    (first.from === outer.line
      ? column !== outer.width
      : doc.sliceString(first.from, mark.from) !== " ".repeat(column))
  )
    return;
  const prefix = /^(?:[-*+]|[0-9]{1,9}[.)]) {1,4}(?=[^ \t\r\n])/.exec(
    doc.sliceString(mark.from, Math.min(first.to, mark.to + 5))
  );
  if (!prefix) return;
  const width = column + prefix[0].length;
  if (width <= maxPrefix)
    return {
      width,
      line: first.from,
      interruptLine: interrupts ? startLine : -1,
    };
}

export function listFence(
  doc: Text,
  fence: SyntaxNode
): MappedFence | undefined {
  if (fence.name !== "FencedCode") return;
  const prefix = listPrefix(doc, fence.parent);
  if (!prefix) return;
  const { width, line } = prefix;
  const open = doc.lineAt(fence.from);
  const openWidth = fence.from - open.from;
  const close = fence.lastChild;
  if (
    openWidth > maxPrefix ||
    openWidth < width ||
    openWidth > width + 3 ||
    (line === open.from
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
    closeWidth > maxPrefix ||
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
