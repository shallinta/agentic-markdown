import {
  language,
  syntaxTree,
  syntaxTreeAvailable,
} from "@codemirror/language";
import type { EditorState } from "@codemirror/state";
import type { Tree } from "@lezer/common";

import { asyncMarkdownSession } from "./async-markdown";
import { needsBackgroundParsing } from "./background-parsing";
import { editorFaultSession } from "./editor-fault";
import { isSafeSource } from "./editor-mode-state";
import {
  headingStructureState,
  type HeadingStructure,
} from "./heading-structure";
import { measureMarkdownTrees } from "./markdown-tree-inventory";

// Controller experiment only. Limit synchronous accounting to short, complete
// parses. Grace experiments temporarily reserve half the available budget
// for background parses while the single eligible active tree is incomplete.
const labUnits = 16 * 1024;
type Estimates = WeakMap<Tree | HeadingStructure, number>;

// An updated parse context alone does not publish the tree to the editor.
export function hasPublishedParse(state: EditorState) {
  const tree = syntaxTree(state);
  return (
    tree.type.isTop &&
    tree.length === state.doc.length &&
    syntaxTreeAvailable(state, state.doc.length)
  );
}

function cost(state: EditorState, estimates?: Estimates, stats?: CostStats) {
  const tree = syntaxTree(state);
  if (stats) {
    stats.checked++;
    stats.treeUnits += tree.length;
    stats.docUnits += state.doc.length;
  }
  if (
    !state.facet(language) ||
    state.doc.length > labUnits ||
    needsBackgroundParsing(state) ||
    isSafeSource(state) ||
    state.field(editorFaultSession).fault
  ) {
    if (stats) stats.excluded++;
    return Infinity;
  }
  if (!hasPublishedParse(state)) {
    if (stats) stats.incomplete++;
    return Infinity;
  }
  // An immutable index identifies its tree too. With no index, cache only
  // the bare tree. A separate worker root can change without a transaction:
  // bypass the memo entirely until this editor has just one root again.
  const index = state.field(headingStructureState, false);
  const worker = state.field(asyncMarkdownSession, false)?.retainedTree;
  const key =
    (worker && worker !== tree) || (index && index.tree !== tree)
      ? undefined
      : (index ?? tree);
  const previous = key && estimates?.get(key);
  if (previous !== undefined) return previous;
  // Deduplicate roots within one editor. Charging per editor is conservative
  // across documents and avoids repeatedly walking all previously admitted trees.
  const sample = measureMarkdownTrees(
    new Map([["", { state }]]),
    () => "background"
  );
  const bytes = sample.accountedBytes + sample.indexBytesByRole.background;
  if (key) estimates?.set(key, bytes);
  return bytes;
}

function costStats() {
  return {
    checked: 0,
    treeUnits: 0,
    docUnits: 0,
    incomplete: 0,
    excluded: 0,
    bytes: 0,
  };
}
type CostStats = ReturnType<typeof costStats>;
export type TrimTrigger = "active" | "tabs" | "idle" | "published" | "other";

interface Decision {
  trigger: TrimTrigger;
  pinned: CostStats;
  background: CostStats;
  total: number;
  kept: number;
  overBudget: number;
  provisional: boolean;
}

function describe(s: CostStats) {
  if (!s.checked) return "未核算";
  const status =
    s.incomplete || s.excluded
      ? `未就绪${s.incomplete} 排除${s.excluded}`
      : `${s.bytes}B`;
  return `${s.treeUnits}/${s.docUnits} ${status}`;
}

function formatDecision({
  trigger,
  pinned,
  background,
  total,
  kept,
  overBudget,
  provisional,
}: Decision) {
  const label = {
    active: "激活",
    tabs: "标签变化",
    idle: "延后",
    published: "解析就绪",
    other: "其他",
  }[trigger];
  return `${label} 保护 ${describe(pinned)} 后台核算 ${background.checked}/${total} ${describe(background)} 超额${overBudget} ${provisional ? "暂留" : "保留"}${kept}`;
}

// Store scalar data only. The ordinary experiment has one protected editor.
// Counts distinguish a skipped candidate from a measured zero-byte one.
export function createParserDecisions() {
  const recent: Decision[] = [];
  return {
    read: () => recent.map(formatDecision),
    begin(trigger: TrimTrigger) {
      const pinned = costStats();
      const background = costStats();
      return {
        pinned,
        background,
        record(
          total: number,
          kept: number,
          overBudget: number,
          provisional: boolean
        ) {
          recent.push({
            trigger,
            pinned,
            background,
            total,
            kept,
            overBudget,
            provisional,
          });
          if (recent.length > 12) recent.shift();
        },
      };
    },
  };
}
export type ParserDecisions = ReturnType<typeof createParserDecisions>;

// Compare identities only. A completed index can arrive after the tree, even
// when there is no further input or change of tab.
export function parserCostChanged(before: EditorState, after: EditorState) {
  return (
    before.doc !== after.doc ||
    syntaxTree(before) !== syntaxTree(after) ||
    before.field(headingStructureState, false) !==
      after.field(headingStructureState, false)
  );
}

/** Return whether a background parser was retained. Never rebuild to fill spare capacity. */
export function trimLabParsers(
  editors: ReadonlyMap<string, { state: EditorState }>,
  recent: readonly string[],
  protectedView: (id: string, state: EditorState) => boolean,
  budget: number,
  pause: (id: string) => void,
  estimates?: Estimates,
  trace?: ReturnType<ParserDecisions["begin"]>,
  grace?: { departing: string; multiple: boolean; schedule: () => void }
) {
  const candidates = new Set<string>();
  const pinned = trace?.pinned ?? (grace ? costStats() : undefined);
  let remaining = budget;
  for (const [id, { state }] of editors) {
    if (protectedView(id, state)) {
      const bytes = cost(state, estimates, pinned);
      if (pinned) pinned.bytes += bytes;
      remaining -= bytes;
    } else if (state.facet(language)) candidates.add(id);
  }
  const total = candidates.size;
  let overBudget = 0;
  let retained = false;
  // Both experiments use one aggregate allowance and one deadline.
  // Never borrow for an excluded or additional protected view.
  const provisional =
    grace && pinned?.checked === 1 && pinned.incomplete === 1
      ? grace
      : undefined;
  if (provisional) remaining = Math.floor(budget / 2);
  for (const id of recent) {
    if (provisional && !provisional.multiple && id !== provisional.departing)
      continue;
    if (!candidates.has(id) || remaining <= 0) continue;
    const bytes = cost(editors.get(id)!.state, estimates, trace?.background);
    if (trace) trace.background.bytes += bytes;
    if (bytes <= remaining) {
      remaining -= bytes;
      candidates.delete(id);
      retained = true;
    } else if (trace && Number.isFinite(bytes)) overBudget++;
  }
  for (const id of candidates) pause(id);
  trace?.record(
    total,
    total - candidates.size,
    overBudget,
    !!provisional && retained
  );
  if (provisional && retained) provisional.schedule();
  return retained;
}
