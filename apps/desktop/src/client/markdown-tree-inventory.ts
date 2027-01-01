import { syntaxTree } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import { Tree } from "@lezer/common";

import { asyncMarkdownSession } from "./async-markdown";
import { headingStructureState } from "./heading-structure";
import { estimateMarkdownTreeGroups } from "./markdown-cache-cost";

type Role = "active" | "visible" | "background";

/** Explicit diagnostic only. Never walk all trees during input or rendering. */
export function measureMarkdownTrees(
  editors: ReadonlyMap<string, { state: EditorState }>,
  roleOf: (id: string, state: EditorState) => Role
) {
  const documents = { active: 0, visible: 0, background: 0 };
  const groups = {
    active: new Set<Tree>(),
    visible: new Set<Tree>(),
    background: new Set<Tree>(),
  };
  let editorTrees = 0;
  let indexTrees = 0;
  let sessionTrees = 0;
  for (const [id, { state }] of editors) {
    const role = roleOf(id, state);
    documents[role]++;
    const roots = groups[role];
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
  // Retention priority must not depend on tab creation or focus order.
  const ordered = [groups.active, groups.visible, groups.background];
  const [active, visible, background] = estimateMarkdownTreeGroups(ordered);
  const bufferBytes =
    active.bufferBytes + visible.bufferBytes + background.bufferBytes;
  const estimatedObjectBytes =
    active.estimatedObjectBytes +
    visible.estimatedObjectBytes +
    background.estimatedObjectBytes;
  return {
    editorTrees,
    indexTrees,
    sessionTrees,
    uniqueRoots: new Set(ordered.flatMap((roots) => [...roots])).size,
    bufferBytes,
    estimatedObjectBytes,
    accountedBytes: bufferBytes + estimatedObjectBytes,
    byRole: {
      active: { documents: documents.active, ...active },
      visible: { documents: documents.visible, ...visible },
      background: { documents: documents.background, ...background },
    },
  };
}
