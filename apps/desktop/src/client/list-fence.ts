import type { Text } from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";

import { maxPrefix, quoteEnd } from "./fence-prefix";
import { FENCE_LIMIT } from "./fence-protocol";
import type { MappedFence } from "./mapped-fence";

// All list columns are relative to the content after the last outer
// quote mark and its optional space. That origin can vary on each line.
function origin(
  head: string,
  quotes: number,
  check?: (offset: number) => boolean
) {
  if (!quotes) return 0;
  const end = quoteEnd(head, quotes, 0, check);
  if (!end) return;
  return end + (head[end] === " " ? 1 : 0);
}

function outerQuotes(parent: SyntaxNode | null) {
  let quotes = 0;
  while (parent?.name === "Blockquote") {
    if (++quotes > maxPrefix) return;
    parent = parent.parent;
  }
  if (parent?.name === "Document")
    return { width: 0, line: -1, interruptLine: -1, quotes };
}

// Walk only the owning items. Each nested marker needs at least two
// characters, even when several markers share the opening line.
export function listPrefix(
  doc: Text,
  item: SyntaxNode | null,
  depth = 1
):
  | { width: number; line: number; interruptLine: number; quotes: number }
  | undefined {
  if (depth > maxPrefix / 2 || item?.name !== "ListItem") return;
  const list = item.parent;
  if (list?.name !== "BulletList" && list?.name !== "OrderedList") return;
  const parent = list.parent;
  const outer =
    parent?.name === "ListItem"
      ? listPrefix(doc, parent, depth + 1)
      : outerQuotes(parent);
  const mark = item.firstChild;
  if (!outer || mark?.name !== "ListMark" || mark.to - mark.from > 10) return;
  // Paragraph interruption applies to the entire chain of markers
  // on the first line, never to a later sibling's own number.
  const start = list.firstChild?.firstChild;
  if (start?.name !== "ListMark" || start.to - start.from > 10) return;
  const startRow = doc.lineAt(start.from);
  const startLine = startRow.number;
  const { quotes } = outer;
  // A new quote can itself interrupt a paragraph. Follow only marks and
  // quote containers on this first line, never a preceding blank line.
  let current = list;
  let before = current.prevSibling;
  for (let i = 0; i < quotes * 2; i++) {
    if (before?.name === "QuoteMark" && before.from >= startRow.from) {
      before = before.prevSibling;
      continue;
    }
    const quote = current.parent;
    if (before || quote?.name !== "Blockquote" || quote.from < startRow.from)
      break;
    current = quote;
    before = quote.prevSibling;
  }
  const interrupts =
    outer.interruptLine === startLine ||
    // The reading parser still applies interruption rules after indented
    // code, including across blank lines and to same-line child markers.
    before?.name === "CodeBlock" ||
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
  const head = listHead(doc, first.from, mark.from, maxPrefix - 2);
  if (head === undefined) return;
  const base = origin(head, quotes);
  if (base === undefined) return;
  const column = head.length - base;
  if (
    column < outer.width ||
    column > outer.width + 3 ||
    (first.from === outer.line
      ? column !== outer.width
      : head.slice(base) !== " ".repeat(column))
  )
    return;
  const prefix = /^(?:[-*+]|[0-9]{1,9}[.)]) {1,4}(?=[^ \t\r\n])/.exec(
    doc.sliceString(mark.from, Math.min(first.to, mark.to + 5))
  );
  if (!prefix) return;
  const width = column + prefix[0].length;
  if (base + width <= maxPrefix)
    return {
      quotes,
      width,
      line: first.from,
      interruptLine: interrupts ? startLine : -1,
    };
}

// The optional file BOM has a source offset but no indentation column.
function listHead(doc: Text, from: number, to: number, limit: number) {
  if (to - from > limit + (from === 0 ? 1 : 0)) return;
  const head = doc.sliceString(from, to);
  const prefix = from === 0 ? head.replace(/^\ufeff/, "") : head;
  if (prefix.length <= limit) return prefix;
}

// Shared by highlighting and editing. Empty blocks and missing language
// names can still have valid boundaries, even when there is nothing to paint.
function listBounds(doc: Text, fence: SyntaxNode) {
  if (fence.name !== "FencedCode") return;
  const prefix = listPrefix(doc, fence.parent);
  if (!prefix) return;
  const { width, line, quotes } = prefix;
  const open = doc.lineAt(fence.from);
  const opener = listHead(doc, open.from, fence.from, maxPrefix);
  if (opener === undefined) return;
  const base = origin(opener, quotes);
  if (base === undefined) return;
  const openWidth = opener.length - base;
  const close = fence.lastChild;
  if (
    openWidth < width ||
    openWidth > width + 3 ||
    (line === open.from
      ? openWidth !== width
      : opener.slice(base) !== " ".repeat(openWidth)) ||
    close?.name !== "CodeMark" ||
    close.from <= open.to
  )
    return;
  const end = doc.lineAt(close.from);
  if (close.from - end.from > maxPrefix) return;
  const closer = doc.sliceString(end.from, close.from);
  const closeBase = origin(closer, quotes);
  if (closeBase === undefined) return;
  const closeWidth = closer.length - closeBase;
  if (
    closeWidth < width ||
    closeWidth > width + 3 ||
    closer.slice(closeBase) !== " ".repeat(closeWidth)
  )
    return;
  return { width, quotes, open, openWidth, close, end, closer };
}

export function editableListFence(doc: Text, fence: SyntaxNode) {
  const bounds = listBounds(doc, fence);
  if (!bounds || bounds.quotes) return false;
  const { width, open, end } = bounds;
  if (end.from - open.to - 1 > FENCE_LIMIT.single) return false;
  if (end.number === open.number + 1) return true;
  const rows = doc.iterLines(open.number + 1, end.number);
  while (!rows.next().done) {
    // Blank lines can omit padding. Never guess a tab's column at a
    // potential closing delimiter or on a continuation of the list.
    const prefix = rows.value.slice(0, width + 4);
    const content = prefix.search(/[^ ]/);
    if (content >= 0 && (content < width || prefix[content] === "\t"))
      return false;
  }
  return true;
}

export function listFence(
  doc: Text,
  fence: SyntaxNode
): MappedFence | undefined {
  const bounds = listBounds(doc, fence);
  if (!bounds) return;
  const { width, quotes, open, openWidth, close, end, closer } = bounds;
  const budget = quotes ? maxPrefix : openWidth;
  const from = open.to + 1;
  const to = end.from - 1;
  // At most one prefix per LF plus the first line's prefix.
  if (to <= from || to - from > (budget + 1) * FENCE_LIMIT.single + budget)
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
  let at = from;
  const checkMark = (offset: number) =>
    advance("QuoteMark") &&
    cursor.from === at + offset &&
    cursor.to === cursor.from + 1;
  for (; at <= to;) {
    const line = doc.lineAt(at);
    const head = doc.sliceString(
      at,
      Math.min(at + budget + (quotes ? 1 : 0), line.to)
    );
    const offset = origin(head, quotes, checkMark);
    if (offset === undefined) return;
    const prefixText = head.slice(offset, offset + openWidth);
    const content = prefixText.search(/[^ ]/);
    if (content >= 0 && (content < width || prefixText[content] === "\t"))
      return;
    // Lezer removes only the list indentation. The language parser also
    // needs up to the opener's extra spaces removed, never actual code.
    const start = Math.min(at + offset + width, line.to);
    const next = Math.min(line.to + 1, to);
    // Lezer may join unindented blank lines to the preceding CodeText.
    // Check the entire covered range without letting it span indentation.
    if (covered > at && start !== at) return;
    if (covered <= at && start < next) {
      if (!advance("CodeText") || cursor.from !== start) return;
      covered = cursor.to;
    }
    if (start < next && covered < next) return;
    const code = at + offset + (content < 0 ? prefixText.length : content);
    if (code - at > budget) return;
    units += next - code;
    if (units > FENCE_LIMIT.single) return;
    lines.push(code - from, line.to - from);
    at = line.to + 1;
  }
  if (
    (quotes && origin(closer, quotes, checkMark) === undefined) ||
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
