import type { parseReadingMarkdown } from "./canonical-parser";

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
