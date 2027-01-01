import { foldedRanges, syntaxTree } from "@codemirror/language";
import { ViewPlugin, type EditorView } from "@codemirror/view";

import { editorFaultSession } from "./editor-fault";
import { getEditorMode, isSafeSource } from "./editor-mode-state";

type VisibleEditor = Pick<EditorView, "state" | "visibleRanges">;
const containers = new Set([
  "Document",
  "Blockquote",
  "BulletList",
  "OrderedList",
  "ListItem",
  "FencedCode",
]);

// Examine the original info token, never a sanitized or truncated display label.
export function needsJavaScript({ state, visibleRanges }: VisibleEditor) {
  if (
    getEditorMode(state) !== "editing" ||
    isSafeSource(state) ||
    state.field(editorFaultSession, false)?.fault
  )
    return false;
  const tree = syntaxTree(state);
  const folds = foldedRanges(state);
  for (const { from, to } of visibleRanges) {
    let found = false;
    if (from >= to) continue;
    tree.iterate({
      from,
      to,
      enter(node) {
        if (found || node.to <= from || node.from >= to) return false;
        if (node.name !== "CodeText") return containers.has(node.name);
        const fence = node.node.parent;
        if (fence?.name !== "FencedCode") return;
        const info = fence.firstChild?.nextSibling;
        if (info?.name !== "CodeInfo") return;
        const prefix = state.sliceDoc(
          info.from,
          Math.min(info.from + 11, info.to)
        );
        if (!/^(js|javascript)(?:[ \t]|$)/i.test(prefix)) return;
        // CM can include short replacements in visibleRanges. A code or
        // ancestor heading fold hides the whole body, even on a full viewport.
        found = true;
        // An unclosed fence can leave its final LF outside the fold.
        const openingEnd = state.doc.lineAt(info.from).to;
        folds.between(openingEnd, openingEnd, (start, end) => {
          if (start <= openingEnd && end > openingEnd) {
            found = false;
            return false;
          }
        });
      },
    });
    if (found) return true;
  }
  return false;
}

async function loadJavaScript() {
  const { parser } = await import("@lezer/javascript");
  const tree = parser.parse("const sample = 42");
  return (
    tree.topNode.getChild("VariableDeclaration")?.getChild("Number") != null
  );
}

// One fixed module per lab. In-flight work owns no view, document or callback
// to an editor. A settled result is observable only through current demand.
export function createFenceLanguageLab(load = loadJavaScript) {
  let active = 0;
  let loads = 0;
  let hits = 0;
  let status: "空闲" | "加载中" | "可用" | "失败" = "空闲";
  async function acquire() {
    if (status === "可用" || status === "加载中") {
      hits++;
      return;
    }
    status = "加载中";
    loads++;
    try {
      status = (await load()) ? "可用" : "失败";
    } catch {
      status = "失败";
    }
  }
  const plugin = ViewPlugin.define((view) => {
    let wanted = false;
    function request(next: boolean) {
      if (next === wanted) return;
      wanted = next;
      active += next ? 1 : -1;
      if (next) void acquire();
    }
    request(needsJavaScript(view));
    return {
      update(update) {
        if (
          update.viewportChanged ||
          update.docChanged ||
          foldedRanges(update.startState) !== foldedRanges(update.state) ||
          update.transactions.some((tr) => tr.reconfigured) ||
          syntaxTree(update.startState) !== syntaxTree(update.state) ||
          update.state.field(editorFaultSession, false)?.fault
        )
          request(needsJavaScript(update.view));
      },
      destroy: () => request(false),
    };
  });
  return {
    plugin,
    read: () => ({ active, loads, hits, status: active ? status : "无需求" }),
  };
}

export type FenceLanguageLab = ReturnType<typeof createFenceLanguageLab>;
