import type { parseReadingMarkdown } from "./canonical-parser";
import { maxPrefix, quoteEnd } from "./fence-prefix";
import { FENCE_LIMIT } from "./fence-protocol";

type Code = Extract<
  ReturnType<typeof parseReadingMarkdown>["children"][number],
  { type: "code" }
>;

/** Only for canonical, top-level fences. The decoded value loses blank lines
 * when indentation and the outer line endings are stripped. */
export function readingFenceLines(node: Code, source: string): number {
  if (!node.position) return 0;
  const { start, end } = node.position;
  const rows = end.line - start.line;
  const from = start.offset;
  const to = end.offset;
  if (from === undefined || to === undefined || rows <= 0) return 0;

  // A root fence followed by more Markdown must be closed. At EOF a
  // trailing line break instead leaves the end point on an empty next row.
  if (to < source.length || end.column === 1) return rows - 1;

  // At EOF without a newline, distinguish a closing fence from a final
  // content row. Only inspect the two marker runs and adjacent whitespace.
  const marker = source[from];
  if (marker !== "~" && marker !== "`") return 0;
  const last = to - end.column + 1;
  let cursor = last;
  while (cursor < last + 3 && source[cursor] === " ") cursor++;
  const mark = cursor;
  if (source[mark] !== marker) return rows;
  while (source[cursor] === marker) cursor++;
  let openingEnd = from;
  while (source[openingEnd] === marker) openingEnd++;
  if (cursor - mark < openingEnd - from) return rows;
  while (source[cursor] === " " || source[cursor] === "\t") cursor++;
  return cursor === to ? rows - 1 : rows;
}

/** Top-level fences only. Removing indentation can join unrelated CR and LF
 * tokens, even at the two breaks trimmed by the Markdown decoder. */
export function readingFenceValue(node: Code, source: string, lines: number) {
  const { value, position } = node;
  const from = position?.start.offset;
  const to = position?.end.offset;
  if (lines < 2 || from === undefined || to === undefined) return value;
  let indent = 0;
  while (indent < 3 && source[from - indent - 1] === " ") indent++;
  if (!indent) return value;

  let rows = 1;
  for (let i = 0; i < value.length; i++) {
    if (value[i] === "\n" || (value[i] === "\r" && value[i + 1] !== "\n"))
      rows++;
  }
  if (rows === lines) return value;

  return (
    checkedIndentedFence(source.slice(from, to), indent, lines, value)?.value ??
    value
  );
}

// Count the optional space following the last quote separately from the
// fence's indentation. A further ">" belongs to the code, even on blank rows.
function quotePrefix(row: string, depth: number) {
  const mark = quoteEnd(row, depth, 0);
  if (!mark || row[mark] === "\t") return;
  return mark + (row[mark] === " " ? 1 : 0);
}

/** The caller supplies the number of enclosing blockquotes, with no lists.
 * Validate physical rows before using decoded text for display or offsets. */
export function quotedReadingFence(node: Code, source: string, depth: number) {
  if (
    !node.position ||
    !Number.isInteger(depth) ||
    depth < 1 ||
    depth > maxPrefix
  )
    return;
  const { start, end } = node.position;
  const from = start.offset,
    to = end.offset;
  const lines = end.line - start.line - 1;
  if (
    from === undefined ||
    to === undefined ||
    from < depth ||
    to > source.length ||
    from >= to ||
    lines < 1 ||
    lines > FENCE_LIMIT.single + 1 ||
    node.value.length > FENCE_LIMIT.single ||
    (to < source.length && !/[\r\n]/.test(source[to]))
  )
    return;
  let at = from;
  const first = source.startsWith("\uFEFF") ? 1 : 0;
  while (at > first && !/[\r\n]/.test(source[at - 1])) {
    at--;
    if (from - at > maxPrefix) return;
  }
  const prefix = source.slice(at, from);
  const width = quotePrefix(prefix, depth);
  if (!width || !/^ {0,3}$/.test(prefix.slice(width))) return;
  const raw = source.slice(from, to);
  const open = /^(~{3,}|\x60{3,})([^\r\n]*)(?:\r\n?|\n)/.exec(raw);
  if (!open || (open[1].startsWith("`") && open[2].includes("`"))) return;
  const body = checkedIndentedFence(
    raw,
    prefix.length - width,
    lines,
    node.value,
    depth
  );
  if (!body?.closingOffset || body.value.length > FENCE_LIMIT.single) return;
  const last = raw.slice(body.closingOffset);
  const closeAt = quotePrefix(last, depth);
  if (!closeAt) return;
  const close = /^( {0,3})(~+|\x60+)[ \t]*$/.exec(last.slice(closeAt));
  if (
    !close ||
    closeAt + close[1].length > maxPrefix ||
    !close[2].startsWith(open[1])
  )
    return;
  return { value: body.value, info: open[2].replace(/^[ \t]+/, "") };
}

// Decode only the body rows. Highlighting also needs the exact position
// after their last line ending to verify the original closing delimiter.
export function checkedIndentedFence(
  raw: string,
  indent: number,
  lines: number,
  value: string,
  depth = 0
) {
  const breaks = /\r\n?|\n/g;
  const opening = breaks.exec(raw);
  if (!opening) return;
  let decoded = opening[0];
  let repaired = "";
  let pendingCR = 0;
  for (let row = 0; row < lines; row++) {
    const rowStart = breaks.lastIndex;
    const match = breaks.exec(raw);
    const last = row === lines - 1;
    if (!match && !last) return;
    const end = match?.index ?? raw.length;
    const width = depth ? quotePrefix(raw.slice(rowStart, end), depth) : 0;
    if (width === undefined) return;
    const start = rowStart + width;
    let at = start;
    while (at < start + indent && raw[at] === " ") at++;
    // A tab crossing the removed prefix leaves spaces up to column four.
    const tab = at < start + indent && raw[at] === "\t";
    if (depth && (tab || at - rowStart > maxPrefix)) return;
    const payload =
      (tab ? " ".repeat(4 - indent) : "") +
      raw.slice(tab ? at + 1 : at, end).replace(/\0/g, "\uFFFD");
    const eol = match?.[0] ?? "";
    decoded += payload + eol;
    // Only separate collisions inside the body. Preserve genuine CRLF
    // and every other unambiguous separator for the clipboard.
    // A collision consumes the whole run: changing only its last CR
    // to LF would just move the collision one row earlier.
    if (pendingCR && (payload || last || eol !== "\r")) {
      const collision = !last && !payload && eol === "\n";
      repaired += (collision ? "\n" : "\r").repeat(pendingCR);
      pendingCR = 0;
    }
    repaired += payload;
    if (!last) {
      if (eol === "\r") pendingCR++;
      else repaired += eol;
    }
  }
  // Require exact agreement with the decoder, including outer trimming.
  return decoded.replace(/^(\r?\n|\r)|(\r?\n|\r)$/g, "") === value
    ? { value: repaired, closingOffset: breaks.lastIndex }
    : undefined;
}
