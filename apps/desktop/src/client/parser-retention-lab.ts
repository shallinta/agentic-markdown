import {
  language,
  syntaxTree,
  syntaxTreeAvailable,
} from "@codemirror/language";
import type { EditorState } from "@codemirror/state";

import { needsBackgroundParsing } from "./background-parsing";
import { editorFaultSession } from "./editor-fault";
import { isSafeSource } from "./editor-mode-state";
import { measureMarkdownTrees } from "./markdown-tree-inventory";

// Controller experiment only. Limit synchronous accounting to short, complete
// parses. A larger or unfinished protected view leaves no speculative capacity.
const labUnits = 16 * 1024;
function cost(state: EditorState) {
  if (
    !state.facet(language) ||
    state.doc.length > labUnits ||
    needsBackgroundParsing(state) ||
    isSafeSource(state) ||
    state.field(editorFaultSession).fault ||
    syntaxTree(state).length !== state.doc.length ||
    !syntaxTreeAvailable(state, state.doc.length)
  )
    return Infinity;
  // Deduplicate roots within one editor. Charging per editor is conservative
  // across documents and avoids repeatedly walking all previously admitted trees.
  const sample = measureMarkdownTrees(
    new Map([["", { state }]]),
    () => "background"
  );
  return sample.accountedBytes + sample.indexBytesByRole.background;
}

/** At transitions only. Never rebuild a paused editor to fill spare capacity. */
export function trimLabParsers(
  editors: ReadonlyMap<string, { state: EditorState }>,
  recent: readonly string[],
  protectedView: (id: string, state: EditorState) => boolean,
  budget: number,
  pause: (id: string) => void
) {
  const candidates = new Set<string>();
  let remaining = budget;
  for (const [id, { state }] of editors) {
    if (protectedView(id, state)) remaining -= cost(state);
    else if (state.facet(language)) candidates.add(id);
  }
  for (const id of recent) {
    if (!candidates.has(id) || remaining <= 0) continue;
    const bytes = cost(editors.get(id)!.state);
    if (bytes <= remaining) {
      remaining -= bytes;
      candidates.delete(id);
    }
  }
  for (const id of candidates) pause(id);
}
