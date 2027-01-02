import type { Text } from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";

import { FENCE_LIMIT } from "./fence-protocol";
import { listPrefix } from "./list-fence";
import type { MappedFence } from "./mapped-fence";

// Keep the same worst-case source scan as a 9-digit indented list fence.
const maxPrefix = 20;

// Read exactly the enclosing depth. A further ">" is part of the code.
// Between marks allow one optional separator plus three indent spaces.
function quoteEnd(
  prefix: string,
  depth: number,
  listWidth: number,
  check?: (offset: number) => boolean
) {
  let at = listWidth;
  for (let level = 0; level < depth; level++) {
    const limit = at + (level ? 4 : 3);
    while (at < limit && prefix[at] === " ") at++;
    if (prefix[at] !== ">" || (check && !check(at))) return;
    at++;
  }
  return at;
}

// Explicit blockquotes at the top level or inside a list. Check the nodes as well
// as the original line boundaries. A partial tree can end with CodeText.
export function quotedFence(
  doc: Text,
  fence: SyntaxNode
): MappedFence | undefined {
  if (fence.name !== "FencedCode") return;
  let parent = fence.parent;
  let depth = 0;
  while (parent?.name === "Blockquote") {
    if (++depth > maxPrefix) return;
    parent = parent.parent;
  }
  if (!depth) return;
  const list =
    parent?.name === "Document"
      ? { width: 0, line: -1 }
      : listPrefix(doc, parent);
  if (!list || list.width + depth > maxPrefix) return;
  const pad = " ".repeat(list.width);
  const width = Math.min(maxPrefix, list.width + 3 + depth * 5);
  const open = doc.lineAt(fence.from);
  const close = fence.lastChild;
  if (
    fence.from - open.from > width ||
    close?.name !== "CodeMark" ||
    close.from <= open.to
  )
    return;
  const opener = doc.sliceString(open.from, fence.from);
  // Only the opening line can contain the item's markers. Continuations
  // must reach the list's content column before any quote indentation.
  if (open.from !== list.line && !opener.startsWith(pad)) return;
  const openingEnd = quoteEnd(opener, depth, list.width);
  if (!openingEnd || !/^ {0,4}$/.test(opener.slice(openingEnd))) return;
  const indent = Math.max(0, opener.length - openingEnd - 1);
  const from = open.to + 1;
  const end = doc.lineAt(close.from);
  const to = end.from - 1;
  // At most one prefix per LF plus the initial line's prefix.
  if (
    to <= from ||
    to - from > (width + 1) * FENCE_LIMIT.single + width ||
    close.from - end.from > width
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
  let at = from;
  const checkMark = (offset: number) =>
    advance("QuoteMark") &&
    cursor.from === at + offset &&
    cursor.to === cursor.from + 1;
  while (at <= to) {
    const line = doc.lineAt(at);
    const head = doc.sliceString(at, Math.min(line.to, at + width + 1));
    if (!head.startsWith(pad)) return;
    const marks = quoteEnd(head, depth, list.width, checkMark);
    if (!marks || marks > width) return;
    // Lezer skips only one optional space. Strip up to the opener's
    // additional indentation for highlighting, leaving literal ">" intact.
    const prefix = head.slice(marks, marks + 1 + indent);
    const content = prefix.search(/[^ ]/);
    if (content >= 0 && prefix[content] === "\t") return;
    const afterMark = at + marks;
    // The extra lookahead distinguishes a full-width prefix followed
    // by code from a prefix which needs another space removed.
    const code = afterMark + (content < 0 ? prefix.length : content);
    if (code - at > width) return;
    const start = afterMark + (prefix.startsWith(" ") ? 1 : 0);
    const next = Math.min(line.to + 1, to);
    // A final blank row has no CodeText. The preceding LF belongs to
    // the previous row, while the separator before the closer is omitted.
    if (
      start < next &&
      (!advance("CodeText") || cursor.from !== start || cursor.to !== next)
    )
      return;
    units += next - code;
    if (units > FENCE_LIMIT.single) return;
    lines.push(code - from, line.to - from);
    at = line.to + 1;
  }
  const closer = doc.sliceString(end.from, close.from);
  if (!closer.startsWith(pad)) return;
  const closingEnd = quoteEnd(closer, depth, list.width, checkMark);
  if (
    !units ||
    !closingEnd ||
    !/^ {0,4}$/.test(closer.slice(closingEnd)) ||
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
