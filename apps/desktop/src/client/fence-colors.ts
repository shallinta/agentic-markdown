import { RangeSetBuilder } from "@codemirror/state";
import { Decoration, EditorView } from "@codemirror/view";

import { FENCE_STYLES, type FenceRows } from "./fence-spans";

// Lab only. Count spans intersecting line content, including a comment
// continued from a previous line. LF itself has no visible content.
const LINE_MARK_LIMIT = 256;
export function boundedFenceRows(texts: readonly string[], rows: FenceRows) {
  let limited = 0;
  const accepted = rows.map((row, index) => {
    if (!row || row.length <= 3 * LINE_MARK_LIMIT) return row;
    const text = texts[index];
    let first = 0;
    for (let start = 0; start < text.length;) {
      const lf = text.indexOf("\n", start);
      const end = lf === -1 ? text.length : lf;
      while (first < row.length && row[first + 1] <= start) first += 3;
      // Ordered, nonoverlapping triples: if mark 257 starts before
      // this line ends, decline the whole block without slicing tokens.
      const extra = first + 3 * LINE_MARK_LIMIT;
      if (extra < row.length && row[extra] < end) {
        limited++;
        return null;
      }
      start = end + 1;
    }
    return row;
  });
  return { rows: accepted, limited };
}

// The class names come only from the fixed, local grammar table.
const marks = new Map<number, Decoration>();
function tokenMark(id: number) {
  let mark = marks.get(id);
  if (!mark) {
    mark = Decoration.mark({ class: "cm-fence-color " + FENCE_STYLES[id] });
    marks.set(id, mark);
  }
  return mark;
}

/** Ordered, validated rows use the same LF coordinates as the editor. */
export function fenceColors(
  bodies: readonly { from: number; to: number }[],
  rows: FenceRows
) {
  const builder = new RangeSetBuilder<Decoration>();
  for (let i = 0; i < bodies.length; i++) {
    const row = rows[i];
    if (!row) continue;
    const { from, to } = bodies[i];
    if (row.length && from + row[row.length - 2] > to) continue;
    for (let j = 0; j < row.length; j += 3)
      builder.add(from + row[j], from + row[j + 1], tokenMark(row[j + 2]));
  }
  return builder.finish();
}

export function fenceColorTheme() {
  const tokens = (...names: string[]) =>
    names.map((name) => ".cm-fence-color.tok-" + name).join(", ");
  return EditorView.baseTheme({
    ".cm-live-code-block": {
      "--fence-keyword": "#8540a0",
      "--fence-value": "#ac3a12",
      "--fence-string": "#096849",
      "--fence-name": "#125ca8",
      "--fence-comment": "#566476",
    },
    ".dark & .cm-live-code-block": {
      "--fence-keyword": "#dbabff",
      "--fence-value": "#ffb388",
      "--fence-string": "#89d9ad",
      "--fence-name": "#89c5ff",
      "--fence-comment": "#a6b4c4",
    },
    [tokens("keyword", "operator", "meta")]: {
      color: "var(--fence-keyword)",
    },
    [tokens("number", "atom", "bool")]: {
      color: "var(--fence-value)",
    },
    [tokens("string", "string2")]: {
      color: "var(--fence-string)",
    },
    [tokens(
      "definition",
      "propertyName",
      "labelName",
      "className",
      "typeName"
    )]: {
      color: "var(--fence-name)",
    },
    ".cm-fence-color.tok-comment": { color: "var(--fence-comment)" },
  });
}
