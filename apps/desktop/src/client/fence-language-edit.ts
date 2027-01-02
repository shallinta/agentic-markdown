import { isolateHistory } from "@codemirror/commands";
import { syntaxTree, syntaxTreeAvailable } from "@codemirror/language";
import {
  Transaction,
  type EditorState,
  type Line,
  type Text,
} from "@codemirror/state";

import { editorFaultSession } from "./editor-fault";
import { getEditorMode, isSafeSource } from "./editor-mode-state";
import { maxPrefix, quoteEnd } from "./fence-prefix";
import { FENCE_LIMIT } from "./fence-protocol";
import { editableListFence } from "./list-fence";
import {
  LONG_LINE_UNITS,
  longLineProtection,
  touchesProtected,
} from "./long-line-protection";

// Accept literal names independently of which grammars have been installed.
// Never derive an edit from a decoded language or a shortened display label.
export function literalName(name: string) {
  return name.length <= 64 && /^[a-zA-Z0-9][a-zA-Z0-9_+.#-]*$/.test(name);
}

// Follow only the caret's container chain. Do not cross between lists
// and quotes, or descend into the fenced block's CodeText children.
function fenceAt(state: EditorState, pos: number) {
  let node = syntaxTree(state).topNode.childBefore(pos + 1);
  let depth = 0;
  while (node?.name === "Blockquote" && pos <= node.to) {
    if (++depth > maxPrefix) return;
    node = node.childBefore(pos + 1);
  }
  let lists = 0;
  while (
    !depth &&
    (node?.name === "BulletList" || node?.name === "OrderedList") &&
    pos <= node.to
  ) {
    if (++lists > maxPrefix / 2) return;
    const item = node.childBefore(pos + 1);
    if (item?.name !== "ListItem" || pos > item.to) return;
    node = item.childBefore(pos + 1);
  }
  if (node?.name === "FencedCode" && pos >= node.from && pos <= node.to)
    return { node, depth, lists };
}

// A valid Lezer closer alone is insufficient: five spaces between two
// quote markers can split the canonical block part way through its body.
function quotedBoundaries(
  doc: Text,
  first: Line,
  last: Line,
  opening: string,
  closing: string,
  depth: number
) {
  for (const prefix of [opening, closing]) {
    const after = quoteEnd(prefix, depth, 0);
    if (
      !after ||
      prefix.length > maxPrefix ||
      !/^ {0,4}$/.test(prefix.slice(after))
    )
      return false;
  }
  if (last.from - first.to - 1 > FENCE_LIMIT.single) return false;
  if (last.number === first.number + 1) return true;
  const rows = doc.iterLines(first.number + 1, last.number);
  while (!rows.next().done) {
    const after = quoteEnd(rows.value, depth, 0);
    if (
      !after ||
      after > maxPrefix ||
      /^ {0,4}\t/.test(rows.value.slice(after, after + 5))
    )
      return false;
  }
  return true;
}

export function currentFenceLanguage(state: EditorState) {
  const { main, ranges } = state.selection;
  if (!main.empty || ranges.length !== 1) return;
  const fence = fenceAt(state, main.head);
  if (fence) return fenceLanguageTarget(state, fence.node.from);
}

/** Internal proposal tied to the precise editor snapshot that owns the opener.
 * The caller must supply the active editor state again when accepting it. */
export function fenceLanguageTarget(state: EditorState, openingFrom: number) {
  const session = state.field(editorFaultSession, false);
  if (
    !session ||
    session.fault ||
    state.readOnly ||
    isSafeSource(state) ||
    getEditorMode(state) !== "editing" ||
    !Number.isSafeInteger(openingFrom) ||
    openingFrom < 0 ||
    openingFrom >= state.doc.length
  )
    return;

  const fence = fenceAt(state, openingFrom);
  if (
    fence?.node.from !== openingFrom ||
    !syntaxTreeAvailable(state, fence.node.to)
  )
    return;
  const { node, depth, lists } = fence;
  const mark = node.firstChild,
    end = node.lastChild;
  if (
    mark?.name !== "CodeMark" ||
    mark.from !== openingFrom ||
    end?.name !== "CodeMark" ||
    end.from <= mark.to ||
    touchesProtected(state.field(longLineProtection), node.from, node.to)
  )
    return;

  const first = state.doc.lineAt(mark.from),
    last = state.doc.lineAt(end.from);
  if (
    first.number === last.number ||
    first.length >= LONG_LINE_UNITS ||
    last.length >= LONG_LINE_UNITS ||
    node.to !== last.to
  )
    return;
  const prefix = first.text.slice(0, mark.from - first.from);
  const opening = first.from === 0 ? prefix.replace(/^\ufeff/, "") : prefix;
  if (lists) {
    if (!editableListFence(state.doc, node)) return;
  } else if (depth) {
    if (
      !quotedBoundaries(
        state.doc,
        first,
        last,
        opening,
        last.text.slice(0, end.from - last.from),
        depth
      )
    )
      return;
  } else if (!/^ {0,3}$/.test(opening)) return;

  const info = mark.nextSibling;
  const from = info?.name === "CodeInfo" ? info.from : first.to;
  if (
    from < mark.to ||
    from > first.to ||
    !/^[ \t]*$/.test(state.sliceDoc(mark.to, from))
  )
    return;
  const raw = state.sliceDoc(from, first.to);
  const split = raw.search(/[ \t]/);
  const language = split < 0 ? raw : raw.slice(0, split);
  const to = from + language.length;
  if (
    info?.name === "CodeInfo" &&
    (!literalName(language) ||
      info.to < to ||
      info.to > first.to ||
      !/^[ \t]*$/.test(state.sliceDoc(info.to, first.to)))
  )
    return;
  const hasMetadata = /[^ \t]/.test(raw.slice(language.length));

  return {
    closingTo: last.to,
    language,
    hasMetadata,
    transaction(current: EditorState | undefined, next: string) {
      if (
        current !== state ||
        session.fault ||
        next === language ||
        (next === "" ? hasMetadata : !literalName(next)) ||
        first.length - language.length + next.length >= LONG_LINE_UNITS
      )
        return;
      return state.update({
        changes: { from, to, insert: next },
        annotations: [
          isolateHistory.of("full"),
          Transaction.userEvent.of("input.fenceLanguage"),
        ],
      });
    },
  };
}
