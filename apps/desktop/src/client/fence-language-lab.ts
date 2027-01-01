import {
  foldedRanges,
  LanguageDescription,
  LanguageSupport,
  LRLanguage,
  syntaxTree,
  syntaxTreeAvailable,
} from "@codemirror/language";
import { ViewPlugin, type EditorView } from "@codemirror/view";
import type { Parser } from "@lezer/common";
import { classHighlighter, highlightTree } from "@lezer/highlight";

import { asyncMarkdownSession } from "./async-markdown";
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

interface Body {
  from: number;
  to: number;
}

function scanVisible({ state, visibleRanges }: VisibleEditor, bodies?: Body[]) {
  if (
    getEditorMode(state) !== "editing" ||
    isSafeSource(state) ||
    state.field(editorFaultSession, false)?.fault
  )
    return false;
  const tree = syntaxTree(state);
  const folds = foldedRanges(state);
  let demand = false;
  let remaining = 4096;
  const complete = state
    .field(asyncMarkdownSession, false)
    ?.hasCompleteTree(state.doc, tree);
  for (const { from, to } of visibleRanges) {
    if (from >= to) continue;
    tree.iterate({
      from,
      to,
      enter(node) {
        if (
          (demand && !bodies) ||
          bodies?.length === 4 ||
          node.to <= from ||
          node.from >= to
        )
          return false;
        if (node.name !== "CodeText") return containers.has(node.name);
        const fence = node.node.parent;
        if (fence?.name !== "FencedCode") return;
        const info = fence.firstChild?.nextSibling;
        if (info?.name !== "CodeInfo") return;
        // Examine the original info token, never a sanitized display label.
        const prefix = state.sliceDoc(
          info.from,
          Math.min(info.from + 11, info.to)
        );
        if (!/^(js|javascript)(?:[ \t]|$)/i.test(prefix)) return;
        // CM can include short replacements in visibleRanges. A code or
        // ancestor heading fold hides the whole body, even on a full viewport.
        let hidden = false;
        // An unclosed fence can leave its final LF outside the fold.
        const openingEnd = state.doc.lineAt(info.from).to;
        folds.between(openingEnd, openingEnd, (start, end) => {
          if (start <= openingEnd && end > openingEnd) {
            hidden = true;
            return false;
          }
        });
        if (hidden) return;
        const close = node.node.nextSibling;
        // With just one empty line, CodeText can include the separator LF.
        if (
          close?.name === "CodeMark" &&
          state.doc.lineAt(close.from).from - 1 <= node.from
        )
          return;
        demand = true;
        if (!bodies) return;
        // A single continuous body maps to Markdown offsets without decoding
        // list indentation or removing quote marks. Never parse a partial block.
        const length = node.to - node.from;
        const afterBom = fence.from === 1 && state.sliceDoc(0, 1) === "\uFEFF";
        if (
          length > 2048 ||
          length > remaining ||
          fence.parent?.name !== "Document" ||
          (!afterBom && state.doc.lineAt(fence.from).from !== fence.from) ||
          node.from !== openingEnd + 1 ||
          close?.name !== "CodeMark" ||
          node.to !== state.doc.lineAt(close.from).from - 1 ||
          (!complete && !syntaxTreeAvailable(state, fence.to)) ||
          bodies.some((body) => body.from === node.from)
        )
          return;
        bodies.push({ from: node.from, to: node.to });
        remaining -= length;
      },
    });
    if ((demand && !bodies) || bodies?.length === 4 || !remaining) break;
  }
  return demand;
}

export function needsJavaScript(view: VisibleEditor) {
  return scanVisible(view);
}

function javascriptLoader() {
  const description = LanguageDescription.of({
    name: "JavaScript",
    alias: ["js"],
    async load() {
      const { parser } = await import("@lezer/javascript");
      return new LanguageSupport(LRLanguage.define({ parser }));
    },
  });
  return async () => (await description.load()).language.parser;
}

type Grammar = Pick<Parser, "parse">;
const empty = () => ({ blocks: 0, units: 0, spans: 0, failures: 0 });

function measure(view: VisibleEditor, parser: Grammar) {
  const bodies: Body[] = [];
  scanVisible(view, bodies);
  const result = empty();
  for (const body of bodies) {
    try {
      const tree = parser.parse(view.state.sliceDoc(body.from, body.to));
      let spans = 0;
      highlightTree(tree, classHighlighter, () => {
        spans++;
      });
      result.blocks++;
      result.units += body.to - body.from;
      result.spans += spans;
    } catch {
      result.failures++;
    }
  }
  return result;
}

function schedule(run: () => void) {
  const timer = setTimeout(run, 60);
  return () => clearTimeout(timer);
}

export function createFenceLanguageLab(
  load: () => Promise<Grammar> = javascriptLoader(),
  defer = schedule
) {
  const active = new Set<{ queue(): void; result: ReturnType<typeof empty> }>();
  let parser: Grammar | undefined;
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
      parser = await load();
    } catch {
      status = "失败";
      return;
    }
    status = "可用";
    for (const slot of active) slot.queue();
  }
  const plugin = ViewPlugin.define((view) => {
    let generation = 0;
    let cancel: (() => void) | undefined;
    const slot = {
      result: empty(),
      queue() {
        const current = generation;
        cancel = defer(() => {
          if (current !== generation || !parser) return;
          cancel = undefined;
          const result = measure(view, parser);
          if (current === generation) slot.result = result;
        });
      },
    };
    function request(next: boolean) {
      generation++;
      cancel?.();
      cancel = undefined;
      slot.result = empty();
      if (!next) {
        active.delete(slot);
        return;
      }
      if (!active.has(slot)) {
        active.add(slot);
        void acquire();
      }
      if (parser) slot.queue();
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
    read: () => ({
      active: active.size,
      loads,
      hits,
      status: active.size ? status : "无需求",
    }),
    parsed() {
      const total = empty();
      for (const { result } of active) {
        total.blocks += result.blocks;
        total.units += result.units;
        total.spans += result.spans;
        total.failures += result.failures;
      }
      return total;
    },
  };
}

export type FenceLanguageLab = ReturnType<typeof createFenceLanguageLab>;
