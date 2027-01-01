import { Facet, type EditorState, type Line } from "@codemirror/state";
import type { SyntaxNode } from "@lezer/common";

import { exactLiveFold, foldEntry } from "./editor-fold-state";

export const fenceLineNumbers = Facet.define<boolean, boolean>({
  combine: (values) => values[0] ?? false,
});

/** The opening and closing marks never count. An unclosed block may end
 * with an LF, in which case last is already the line before the empty EOF. */
export function fenceBodyRows(
  state: EditorState,
  node: SyntaxNode,
  first: Line,
  last: Line
) {
  if (node.parent?.name !== "Document" || first.number === last.number) return;
  const opening = node.firstChild;
  if (opening?.name !== "CodeMark") return;
  const end = node.lastChild;
  const closed = end?.name === "CodeMark" && end.from !== opening.from;
  const count = last.number - first.number - (closed ? 1 : 0);
  if (!count) return;
  const range = { from: first.to, to: closed ? node.to : last.to };
  if (
    foldEntry(state, range)?.kind === "fencedCode" &&
    exactLiveFold(state, range)
  )
    return;
  return {
    count,
    style: `--fence-digits: ${Math.max(2, String(count).length)}ch`,
  };
}
