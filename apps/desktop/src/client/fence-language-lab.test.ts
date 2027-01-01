import { expect, test } from "bun:test";

import { editorFaultSession } from "./editor-fault";
import {
  pauseEditorParser,
  safeSourceEffects,
  switchEditorMode,
} from "./editor-mode";
import { createFenceLanguageLab, needsJavaScript } from "./fence-language-lab";
import {
  codeToggleTransaction,
  headingStructureReady,
} from "./heading-folding";
import { headingStructureSteps } from "./heading-structure";
import { createRawEditorState } from "./raw-buffer";

function editor(text = "~~~js\n42\n~~~") {
  return {
    state: createRawEditorState(text),
    visibleRanges: [{ from: 0, to: text.length }],
  };
}

test("only visible code text inside a supported raw fence requests JavaScript", () => {
  for (const info of [
    "js",
    "JS",
    "javascript",
    "JavaScript title",
    "js\textra",
  ])
    expect(needsJavaScript(editor(`> ~~~${info}\n> 42\n> ~~~`))).toBe(true);
  for (const info of [
    "",
    "js!",
    "j\u202es",
    "js/path",
    "javascriptX",
    "other js",
  ])
    expect(needsJavaScript(editor(`~~~${info}\n42\n~~~`))).toBe(false);
  for (const text of ["    js", "`js`", "~~~js\n~~~", "正文"])
    expect(needsJavaScript(editor(text))).toBe(false);
  const view = editor();
  view.visibleRanges = [
    { from: 0, to: 6 },
    { from: 8, to: 12 },
  ];
  expect(needsJavaScript(view)).toBe(false);
  view.visibleRanges.push({ from: 7, to: 8 });
  expect(needsJavaScript(view)).toBe(true);
});

test("source, isolated, paused and failed sessions do not request a grammar", () => {
  const view = editor();
  for (const effects of [
    switchEditorMode("source"),
    safeSourceEffects(),
    pauseEditorParser(),
  ])
    expect(
      needsJavaScript({ ...view, state: view.state.update({ effects }).state })
    ).toBe(false);
  view.state.field(editorFaultSession).fault = "parser";
  expect(needsJavaScript(view)).toBe(false);
});

function mount(
  lab: ReturnType<typeof createFenceLanguageLab>,
  view = editor()
) {
  // Exercise the real plugin lifecycle without a browser DOM.
  const plugin = (
    lab.plugin as unknown as {
      create(editorView: typeof view): {
        update(update: {
          view: typeof view;
          viewportChanged: boolean;
          state?: typeof view.state;
          startState?: typeof view.state;
          transactions?: never[];
        }): void;
        destroy(): void;
      };
    }
  ).create(view);
  return {
    destroy: () => plugin.destroy(),
    change(state: typeof view.state) {
      const startState = view.state;
      view.state = state;
      plugin.update({
        view,
        viewportChanged: false,
        startState,
        state,
        transactions: [],
      });
    },
    visible(show: boolean) {
      view.visibleRanges = show ? [{ from: 6, to: 8 }] : [];
      plugin.update({ view, viewportChanged: true });
    },
  };
}

test("short folds suppress demand even when visibleRanges do not change", () => {
  for (const text of [
    "~~~js\n42\n~~~",
    "~~~js\n42\n",
    "~~~js\n42\n\n",
    "> ~~~js\n> 42\n> ~~~",
    "~~~js\n42\n~~~\n\n~~~js\n43\n~~~",
  ]) {
    const view = editor(text);
    const task = headingStructureSteps(view.state);
    let next = task.next();
    while (!next.done) next = task.next();
    const state = view.state.update({
      effects: headingStructureReady.of(next.value),
    }).state;
    const folded = codeToggleTransaction(state, next.value.code[0])!.state;
    const more = next.value.code.length > 1;
    const lab = createFenceLanguageLab(() => Promise.resolve(true));
    const plugin = mount(lab, { ...view, state: folded });
    expect(lab.read().loads).toBe(more ? 1 : 0);
    plugin.change(state);
    expect(lab.read().active).toBe(1);
    plugin.change(folded);
    expect(lab.read().active).toBe(more ? 1 : 0);
    plugin.destroy();
  }
});

test("one in-flight load per window, no stale consumer after teardown", async () => {
  const pending = Promise.withResolvers<boolean>();
  const lab = createFenceLanguageLab(() => pending.promise);
  const first = mount(lab);
  const second = mount(lab);
  first.visible(true);
  expect(lab.read()).toEqual({
    active: 2,
    loads: 1,
    hits: 1,
    status: "加载中",
  });
  first.destroy();
  first.destroy();
  second.visible(false);
  pending.resolve(true);
  await pending.promise;
  expect(lab.read()).toEqual({
    active: 0,
    loads: 1,
    hits: 1,
    status: "无需求",
  });
  second.visible(true);
  expect(lab.read()).toEqual({ active: 1, loads: 1, hits: 2, status: "可用" });
  expect(createFenceLanguageLab().read().loads).toBe(0);
  second.destroy();
});

test("a failed import is contained and only retried on a fresh demand", async () => {
  let attempts = 0;
  const lab = createFenceLanguageLab(() => {
    if (!attempts++) return Promise.reject(new Error("unavailable"));
    return Promise.resolve(true);
  });
  const view = mount(lab);
  await Promise.resolve();
  view.visible(true);
  expect(lab.read().status).toBe("失败");
  view.visible(false);
  view.visible(true);
  await Promise.resolve();
  expect(lab.read()).toEqual({ active: 1, loads: 2, hits: 0, status: "可用" });
  view.destroy();
});
