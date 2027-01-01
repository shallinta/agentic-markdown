import {
  language,
  syntaxTree,
  syntaxTreeAvailable,
} from "@codemirror/language";
import type { EditorState } from "@codemirror/state";

import { createMainImageSample } from "./editor-cache-snapshot";
import { editorFaultSession, type EditorFaultSession } from "./editor-fault";
import { fenceColorTheme } from "./fence-colors";
import { createFenceLanguageLab, loadFenceWorker } from "./fence-language-lab";
import { headingStructureState } from "./heading-structure";
import { MARKDOWN_DERIVED_TOTAL_BUDGET } from "./markdown-cache-cost";
import { createParserDecisions } from "./parser-retention-lab";
import { createSourceHighlightSample } from "./source-highlighting";
import { createTabSwitchTiming } from "./tab-switch-timing";

export function createMainParserLab(
  mode: unknown,
  readInflight?: () => number
) {
  if (
    mode !== "baseline" &&
    mode !== "retain" &&
    mode !== "grace" &&
    mode !== "fence-worker" &&
    mode !== "fence-color" &&
    mode !== "fence-reuse" &&
    mode !== "fence-bounded" &&
    mode !== "fence-lines" &&
    mode !== "grace-multi"
  )
    return undefined;
  const retain = mode !== "baseline";
  const images = createMainImageSample(retain, readInflight);
  const highlights = createSourceHighlightSample();
  const colorModes = {
    "fence-lines": "lines",
    "fence-bounded": "bounded",
    "fence-reuse": "reuse",
    "fence-color": true,
  } as const;
  const color =
    mode in colorModes ? colorModes[mode as keyof typeof colorModes] : false;
  const background = mode === "fence-worker" || !!color;
  const fences = createFenceLanguageLab(
    background ? loadFenceWorker : undefined,
    undefined,
    color
  );
  return {
    label: {
      baseline: "切走暂停",
      retain: "保留解析",
      grace: "有限暂留",
      "fence-worker": "围栏后台解析",
      "fence-color": "围栏着色实验",
      "fence-reuse": "围栏翻页复用",
      "fence-bounded": "围栏密度实验",
      "fence-lines": "围栏逐行着色",
      "grace-multi": "多篇暂留",
    }[mode],
    sample: createParserReuseSample(),
    images,
    fences,
    timing: createTabSwitchTiming(),
    options: {
      sourceHighlightLab: highlights,
      fenceLanguageLab: color
        ? [fences.plugin, fenceColorTheme()]
        : fences.plugin,
      imageBudgetLab: retain ? images : undefined,
      parserGraceLab:
        mode === "grace-multi"
          ? ("multi" as const)
          : mode === "grace" || background,
      parserDecisions: retain ? createParserDecisions() : undefined,
      parserRetentionLabBytes: retain ? MARKDOWN_DERIVED_TOTAL_BUDGET : 0,
    },
  };
}

function completeTree(state: EditorState) {
  const tree = syntaxTree(state);
  // A worker placeholder can span the whole document, and a completed
  // parse context may still be awaiting publication to the view.
  return state.facet(language) &&
    !state.field(editorFaultSession).fault &&
    tree.type.isTop &&
    tree.length === state.doc.length &&
    syntaxTreeAvailable(state, state.doc.length)
    ? tree
    : null;
}

interface Visit {
  tree?: WeakSet<object>;
  index?: WeakSet<object>;
}

// Only compare actual view lifetimes. Neither the session nor the previous
// parse should stay alive because the experiment wants to measure a hit.
export function createParserReuseSample() {
  const visits = new WeakMap<EditorFaultSession, Visit>();
  const totals = { trees: 0, treeHits: 0, indexes: 0, indexHits: 0 };
  return {
    read: () => ({ ...totals }),
    mount(state: EditorState) {
      const session = state.field(editorFaultSession);
      const previous = visits.get(session);
      if (previous?.tree && !session.fault) {
        totals.trees++;
        const tree = completeTree(state);
        if (tree && previous.tree.has(tree)) totals.treeHits++;
        if (previous.index) {
          totals.indexes++;
          const index = state.field(headingStructureState, false);
          if (tree && index && previous.index.has(index)) totals.indexHits++;
        }
      }
      const visit: Visit = {};
      visits.set(session, visit);
      return (last: EditorState) => {
        if (visits.get(session) !== visit) return;
        visits.delete(session);
        if (last.field(editorFaultSession) !== session) return;
        const tree = completeTree(last);
        if (!tree) return;
        const index = last.field(headingStructureState, false);
        visits.set(session, {
          tree: new WeakSet([tree]),
          index: index ? new WeakSet([index]) : undefined,
        });
      };
    },
  };
}

export type ParserReuseSample = ReturnType<typeof createParserReuseSample>;
