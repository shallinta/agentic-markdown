import { RangeSetBuilder } from "@codemirror/state";
import { Decoration, EditorView, type DecorationSet } from "@codemirror/view";

import { fenceTokens } from "./fence-presentation";
import { FENCE_STYLES } from "./fence-protocol";

export { boundedFenceRows } from "./fence-presentation";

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
  rows: readonly (Uint16Array | Uint32Array | null)[],
  retain?: (index: number) => DecorationSet | undefined
) {
  const builder = new RangeSetBuilder<Decoration>();
  for (let i = 0; i < bodies.length; i++) {
    const { from, to } = bodies[i];
    const row = rows[i];
    if (!row) {
      // Already painted blocks and pending modules can keep existing marks.
      // Explicit failures must clear their block.
      const cursor = retain?.(i)?.iter(from);
      if (cursor) {
        while (cursor.value && cursor.from < to) {
          if (cursor.from >= from && cursor.to <= to)
            builder.add(cursor.from, cursor.to, cursor.value);
          cursor.next();
        }
      }
      continue;
    }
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
    [tokens(...fenceTokens.keyword)]: {
      color: "var(--fence-keyword)",
    },
    [tokens(...fenceTokens.value)]: {
      color: "var(--fence-value)",
    },
    [tokens(...fenceTokens.string)]: {
      color: "var(--fence-string)",
    },
    [tokens(...fenceTokens.name)]: {
      color: "var(--fence-name)",
    },
    [tokens(...fenceTokens.comment)]: { color: "var(--fence-comment)" },
  });
}
