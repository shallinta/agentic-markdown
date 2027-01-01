import type { Text } from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";

import { FENCE_LIMIT } from "./fence-protocol";
import type { MappedFence } from "./mapped-fence";

// Only direct, unindented blockquotes. Check the actual parser nodes as well
// as the original line boundaries. A partial tree can end with CodeText.
export function quotedFence(
  doc: Text,
  fence: SyntaxNode
): MappedFence | undefined {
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
