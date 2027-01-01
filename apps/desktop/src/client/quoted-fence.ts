import type { Text } from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";

import { FENCE_LIMIT } from "./fence-protocol";
import type { MappedFence } from "./mapped-fence";

// Three leading spaces, a quote mark, one optional space and up to three
// spaces of fence indentation. Keep the scan bounded even for long lines.
const markPrefix = /^ {0,3}>( {0,4})$/;
const maxPrefix = 8;

// Only direct, explicit blockquotes. Check the actual parser nodes as well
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
    fence.from - open.from > maxPrefix ||
    close?.name !== "CodeMark" ||
    close.from <= open.to
  )
    return;
  const opener = markPrefix.exec(doc.sliceString(open.from, fence.from));
  if (!opener) return;
  const indent = Math.max(0, opener[1].length - 1);
  const from = open.to + 1;
  const end = doc.lineAt(close.from);
  const to = end.from - 1;
  // Even at full capacity the source offsets fit in Uint16.
  if (
    to <= from ||
    to - from > (maxPrefix + 1) * FENCE_LIMIT.single + maxPrefix ||
    close.from - end.from > maxPrefix
  )
    return;
  const closer = markPrefix.exec(doc.sliceString(end.from, close.from));
  if (!closer) return;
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
    if (
      !advance("QuoteMark") ||
      cursor.from < at ||
      cursor.from > at + 3 ||
      cursor.to !== cursor.from + 1
    )
      return;
    const line = doc.lineAt(at);
    const afterMark = cursor.to;
    if (
      afterMark > line.to ||
      !/^ {0,3}>$/.test(doc.sliceString(at, afterMark))
    )
      return;
    // Lezer skips only one optional space. Strip up to the opener's
    // additional indentation for highlighting, leaving literal ">" intact.
    const prefix = doc.sliceString(
      afterMark,
      Math.min(line.to, afterMark + 1 + indent)
    );
    const content = prefix.search(/[^ ]/);
    if (content >= 0 && prefix[content] === "\t") return;
    const start = afterMark + (prefix.startsWith(" ") ? 1 : 0);
    const next = Math.min(line.to + 1, to);
    // A final blank row has no CodeText. The preceding LF belongs to
    // the previous row, while the separator before the closer is omitted.
    if (
      start < next &&
      (!advance("CodeText") || cursor.from !== start || cursor.to !== next)
    )
      return;
    const code = afterMark + (content < 0 ? prefix.length : content);
    units += next - code;
    if (units > FENCE_LIMIT.single) return;
    lines.push(code - from, line.to - from);
    at = line.to + 1;
  }
  if (
    !units ||
    !advance("QuoteMark") ||
    cursor.to !== close.from - closer[1].length ||
    cursor.from !== cursor.to - 1 ||
    !advance("CodeMark") ||
    cursor.from !== close.from
  )
    return;
  return { from, to, units, lines: Uint16Array.from(lines) };
}
