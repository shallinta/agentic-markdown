import { isolateHistory } from "@codemirror/commands";
import { syntaxTree, syntaxTreeAvailable } from "@codemirror/language";
import { Transaction, type EditorState } from "@codemirror/state";

import { editorFaultSession } from "./editor-fault";
import { getEditorMode, isSafeSource } from "./editor-mode-state";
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

export function currentFenceLanguage(state: EditorState) {
  const { main, ranges } = state.selection;
  if (!main.empty || ranges.length !== 1) return;
  // Include the end of the closing line, never the following paragraph.
  const root = syntaxTree(state).topNode;
  const fence = root.childBefore(main.head + 1);
  if (fence?.name === "FencedCode" && main.head <= fence.to)
    return fenceLanguageTarget(state, fence.from);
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

  const node = syntaxTree(state).topNode.childAfter(openingFrom);
  if (
    node?.name !== "FencedCode" ||
    node.from !== openingFrom ||
    !syntaxTreeAvailable(state, node.to)
  )
    return;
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
  if (
    !/^ {0,3}$/.test(first.from === 0 ? prefix.replace(/^\ufeff/, "") : prefix)
  )
    return;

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
