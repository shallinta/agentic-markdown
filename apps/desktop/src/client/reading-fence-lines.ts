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
function quotePrefix(row: string, depth: number, start = 0) {
  const mark = quoteEnd(row, depth, start);
  if (!mark || row[mark] === "\t") return;
  return mark + (row[mark] === " " ? 1 : 0);
}

export interface ReadingListPrefix {
  line: number;
  // Relative to the end of the outer quote prefix on each physical row.
  width: number;
  outerQuotes?: number;
  innerQuotes?: number;
}

const rootListPrefix: ReadingListPrefix = { line: -1, width: 0 };

function listStart(row: string, outerQuotes?: number) {
  return outerQuotes ? quotePrefix(row, outerQuotes) : 0;
}

export function listInQuote(depth: number): ReadingListPrefix | undefined {
  if (!depth) return rootListPrefix;
  if (depth + 2 <= maxPrefix) return { ...rootListPrefix, outerQuotes: depth };
}

export function quoteInList(parent: ReadingListPrefix) {
  if (parent.outerQuotes) return;
  const innerQuotes = (parent.innerQuotes ?? 0) + 1;
  if (parent.width + innerQuotes <= maxPrefix)
    return { ...parent, innerQuotes };
}

function lineStart(source: string, from: number) {
  const first = source.startsWith("\uFEFF") ? 1 : 0;
  let at = from;
  while (at > first && !/[\r\n]/.test(source[at - 1])) {
    at--;
    if (from - at > maxPrefix) return;
  }
  return at;
}

// Measure the item's marker once. Another marker on that line must start
// immediately after its parent prefix. Later lines need spaces instead.
export function readingListPrefix(
  source: string,
  offset: number | undefined,
  parent: ReadingListPrefix
): ReadingListPrefix | undefined {
  if (
    parent.innerQuotes ||
    offset === undefined ||
    offset < 0 ||
    offset >= source.length
  )
    return;
  const line = lineStart(source, offset);
  if (line === undefined) return;
  const { outerQuotes } = parent;
  const start = listStart(source.slice(line, offset), outerQuotes);
  if (start === undefined) return;
  const column = offset - line - start;
  if (
    line === parent.line
      ? column !== parent.width
      : line < parent.line ||
        column < parent.width ||
        column > parent.width + 3 ||
        !/^ *$/.test(source.slice(line + start, offset))
  )
    return;
  const head = source.slice(offset, offset + maxPrefix + 1);
  const marker = /^(?:[-+*]|[0-9]{1,9}[.)])/.exec(head)?.[0];
  if (!marker) return;
  const after = head.slice(marker.length);
  // A marker on a line by itself has a one-space continuation, regardless
  // of trailing spaces. Reject tabs and ambiguous over-indented first rows.
  const padding =
    /^ {1,4}(?=[^ \t\r\n])/.exec(after)?.[0].length ??
    (/^ *[\r\n]/.test(after) ? 1 : 0);
  const width = column + marker.length + padding;
  if (padding && start + width <= maxPrefix)
    return { line, width, outerQuotes };
}

// An empty physical row can have less indentation than its list item.
function listPadding(row: string, width: number, start: number) {
  const end = Math.min(start + width, row.length);
  if (/^ *$/.test(row.slice(start, end))) return end;
}

function continuationPrefix(
  row: string,
  container: number | ReadingListPrefix
) {
  if (typeof container === "number") return quotePrefix(row, container);
  const start = listStart(row, container.outerQuotes);
  if (start === undefined) return;
  const padding = listPadding(row, container.width, start);
  if (!container.innerQuotes) return padding;
  if (padding === container.width)
    return quotePrefix(row, container.innerQuotes, padding);
}

/** Number for pure blockquotes, measured prefix for lists with optional quotes. Validate
 * physical rows before using decoded text for display or offsets. */
export function nestedReadingFence(
  node: Code,
  source: string,
  container: number | ReadingListPrefix
) {
  const size = typeof container === "number" ? container : container.width;
  if (!node.position || !Number.isInteger(size) || size < 1 || size > maxPrefix)
    return;
  const { start, end } = node.position;
  const from = start.offset,
    to = end.offset;
  const lines = end.line - start.line - 1;
  if (
    from === undefined ||
    to === undefined ||
    from < size ||
    to > source.length ||
    from >= to ||
    lines < 1 ||
    lines > FENCE_LIMIT.single + 1 ||
    node.value.length > FENCE_LIMIT.single ||
    (to < source.length && !/[\r\n]/.test(source[to]))
  )
    return;
  const at = lineStart(source, from);
  if (at === undefined) return;
  const prefix = source.slice(at, from);
  let width: number | undefined;
  if (typeof container === "number") width = quotePrefix(prefix, container);
  else if (at === container.line) {
    // Only the marker line can contain non-space list padding.
    if (container.innerQuotes)
      width = quotePrefix(prefix, container.innerQuotes, size);
    else {
      const start = listStart(prefix, container.outerQuotes);
      if (start !== undefined && prefix.length === start + size)
        width = prefix.length;
    }
  } else if (at > container.line) {
    // Include the first fence character: a short blank prefix is valid
    // only in the body, never before the opening delimiter.
    width = continuationPrefix(source.slice(at, from + 1), container);
  }
  if (!width || !/^ {0,3}$/.test(prefix.slice(width))) return;
  const raw = source.slice(from, to);
  const open = /^(~{3,}|\x60{3,})([^\r\n]*)(?:\r\n?|\n)/.exec(raw);
  if (!open || (open[1].startsWith("`") && open[2].includes("`"))) return;
  const body = checkedIndentedFence(
    raw,
    prefix.length - width,
    lines,
    node.value,
    container
  );
  if (!body?.closingOffset || body.value.length > FENCE_LIMIT.single) return;
  const last = raw.slice(body.closingOffset);
  const closeAt = continuationPrefix(last, container);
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
  container?: number | ReadingListPrefix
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
    const width =
      container === undefined
        ? 0
        : continuationPrefix(raw.slice(rowStart, end), container);
    if (width === undefined) return;
    const start = rowStart + width;
    let at = start;
    while (at < start + indent && raw[at] === " ") at++;
    // A tab crossing the removed prefix leaves spaces up to column four.
    const tab = at < start + indent && raw[at] === "\t";
    if (container && (tab || at - rowStart > maxPrefix)) return;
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
