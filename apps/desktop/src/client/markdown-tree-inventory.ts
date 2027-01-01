import { syntaxTree } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import { Tree } from "@lezer/common";

import { asyncMarkdownSession } from "./async-markdown";
import { headingStructureState } from "./heading-structure";
import { estimateMarkdownTreesCost } from "./markdown-cache-cost";

/** Explicit diagnostic only. Never walk all trees during input or rendering. */
export function measureMarkdownTrees(
  editors: Iterable<{ state: EditorState }>
) {
  const roots = new Set<Tree>();
  let editorTrees = 0;
  let indexTrees = 0;
  let sessionTrees = 0;
  for (const { state } of editors) {
    const editor = syntaxTree(state);
    const index = state.field(headingStructureState, false)?.tree;
    const session = state.field(asyncMarkdownSession, false)?.retainedTree;
    // Tree.empty is CM's shared sentinel when a language has been removed.
    // A real pending placeholder, on the other hand, has an allocation.
    if (editor !== Tree.empty) {
      editorTrees++;
      roots.add(editor);
    }
    if (index && index !== Tree.empty) {
      indexTrees++;
      roots.add(index);
    }
    if (session) {
      sessionTrees++;
      roots.add(session);
    }
  }
  return {
    editorTrees,
    indexTrees,
    sessionTrees,
    uniqueRoots: roots.size,
    ...estimateMarkdownTreesCost(roots),
  };
}
