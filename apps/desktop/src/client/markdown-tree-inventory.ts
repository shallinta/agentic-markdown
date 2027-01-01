import { syntaxTree } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import { Tree } from "@lezer/common";

import { asyncMarkdownSession } from "./async-markdown";
import {
  headingStructureState,
  type HeadingStructure,
} from "./heading-structure";
import { estimateMarkdownTreeGroups } from "./markdown-cache-cost";

type Role = "active" | "visible" | "background";

// Same estimates as markdown-cache-cost. The tree has its own ledger and the
// document is authoritative. Charge the UTF-16 label once per unique code item.
function measureIndexes(groups: Record<Role, Set<HeadingStructure>>) {
  const seen = new Set<object>();
  const bytes = { active: 0, visible: 0, background: 0 };
  for (const role of ["active", "visible", "background"] as const) {
    for (const index of groups[role]) {
      if (seen.has(index)) continue;
      seen.add(index);
      bytes[role] += 64;
      if (index.frontmatter && !seen.has(index.frontmatter)) {
        seen.add(index.frontmatter);
        bytes[role] += 64;
      }
      for (const list of [index.sections, index.code]) {
        if (seen.has(list)) continue;
        seen.add(list);
        bytes[role] += 24 + 8 * list.length;
        for (const item of list) {
          if (seen.has(item)) continue;
          seen.add(item);
          bytes[role] += 64;
          if ("languageLabel" in item)
            bytes[role] += 2 * item.languageLabel.length;
        }
      }
    }
  }
  return bytes;
}

/** Explicit diagnostic only. Never walk all trees during input or rendering. */
export function measureMarkdownTrees(
  editors: ReadonlyMap<string, { state: EditorState }>,
  roleOf: (id: string, state: EditorState) => Role
) {
  const documents = { active: 0, visible: 0, background: 0 };
  const indexes = {
    active: new Set<HeadingStructure>(),
    visible: new Set<HeadingStructure>(),
    background: new Set<HeadingStructure>(),
  };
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
    const index = state.field(headingStructureState, false);
    const session = state.field(asyncMarkdownSession, false)?.retainedTree;
    // Tree.empty is CM's shared sentinel when a language has been removed.
    // A real pending placeholder, on the other hand, has an allocation.
    if (editor !== Tree.empty) {
      editorTrees++;
      roots.add(editor);
    }
    if (index) indexes[role].add(index);
    if (index && index.tree !== Tree.empty) {
      indexTrees++;
      roots.add(index.tree);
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
    // Keep tree costs comparable with earlier tree-only budget measurements.
    indexBytesByRole: measureIndexes(indexes),
    byRole: {
      active: { documents: documents.active, ...active },
      visible: { documents: documents.visible, ...visible },
      background: { documents: documents.background, ...background },
    },
  };
}
