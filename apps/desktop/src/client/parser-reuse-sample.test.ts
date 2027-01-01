import { expect, test } from "bun:test";

import {
  ensureSyntaxTree,
  syntaxTree,
  syntaxTreeAvailable,
} from "@codemirror/language";

import { editorFaultSession, reportEditorFault } from "./editor-fault";
import { pauseEditorParser, resumeEditorParser } from "./editor-mode";
import {
  headingStructureReady,
  headingStructureSteps,
} from "./heading-structure";
import { MARKDOWN_DERIVED_TOTAL_BUDGET } from "./markdown-cache-cost";
import {
  createMainParserLab,
  createParserReuseSample,
} from "./parser-reuse-sample";
import { createRawEditorState } from "./raw-buffer";

const text = "# 标题\n\n正文";
function indexed() {
  const state = createRawEditorState(text);
  const steps = headingStructureSteps(state);
  let step = steps.next();
  while (!step.done) step = steps.next();
  return state.update({ effects: headingStructureReady.of(step.value) }).state;
}
const empty = { trees: 0, treeHits: 0, indexes: 0, indexHits: 0 };

test("only explicit ordinary window experiments create counters and retain never changes input rules", () => {
  for (const value of [undefined, null, true, 1, "1", "retain ", "off", {}])
    expect(createMainParserLab(value)).toBeUndefined();
  const baseline = createMainParserLab("baseline")!;
  const retained = createMainParserLab("retain")!;
  expect(baseline.images).not.toBe(retained.images);
  expect(createMainParserLab("grace")!.images.diagnostics()).toBeUndefined();
  expect(baseline.options.parserRetentionLabBytes).toBe(0);
  expect(baseline.options.parserDecisions).toBeUndefined();
  expect(retained.options.parserRetentionLabBytes).toBe(
    MARKDOWN_DERIVED_TOTAL_BUDGET
  );
  expect(retained.options.parserDecisions?.read()).toEqual([]);
  const state = indexed();
  retained.sample.mount(state)(state);
  retained.sample.mount(state);
  expect(retained.sample.read().treeHits).toBe(1);
  expect(baseline.sample.read()).toEqual(empty);
  expect(createMainParserLab("retain")!.sample.read()).toEqual(empty);
});

test("multi grace uses the same image and parser budgets with a separate opt-in", () => {
  for (const value of ["grace-multi ", "GRACE-MULTI", ["grace-multi"]])
    expect(createMainParserLab(value)).toBeUndefined();
  const group = createMainParserLab("grace-multi")!;
  expect(group.label).toBe("多篇暂留");
  expect(group.options.imageBudgetLab).toBe(group.images);
  expect(group.options.parserGraceLab).toBe("multi");
  expect(group.options.parserRetentionLabBytes).toBe(
    MARKDOWN_DERIVED_TOTAL_BUDGET
  );
});

test("single grace enables the provisional hold within the same retention budget", () => {
  for (const value of ["grace ", "GRACE", 'grace";', ["grace"]])
    expect(createMainParserLab(value)).toBeUndefined();
  const baseline = createMainParserLab("baseline")!;
  const retained = createMainParserLab("retain")!;
  const grace = createMainParserLab("grace")!;
  expect(baseline.options.imageBudgetLab).toBeUndefined();
  expect(baseline.images.mount(() => undefined).notifyGrowth).toBeUndefined();
  expect(retained.options.imageBudgetLab).toBe(retained.images);
  expect(grace.options.imageBudgetLab).toBe(grace.images);
  expect(baseline.label).toBe("切走暂停");
  expect(retained.label).toBe("保留解析");
  expect(grace.label).toBe("有限暂留");
  expect(baseline.options.parserGraceLab).toBe(false);
  expect(retained.options.parserGraceLab).toBe(false);
  expect(grace.options.parserGraceLab).toBe(true);
  expect(grace.options.parserRetentionLabBytes).toBe(
    retained.options.parserRetentionLabBytes
  );
  expect(grace.options.parserDecisions?.read()).toEqual([]);
  expect(grace.options.parserDecisions).not.toBe(
    retained.options.parserDecisions
  );
});

test("a fault between views invalidates the incoming parse", () => {
  const probe = createParserReuseSample();
  const state = indexed();
  probe.mount(state)(state);
  reportEditorFault(state.field(editorFaultSession), "parser");
  probe.mount(state);
  expect(probe.read()).toEqual(empty);
});

test("a completed parse context does not make an unpublished prefix eligible", () => {
  const probe = createParserReuseSample();
  const state = createRawEditorState("# 文\n\n".repeat(900));
  const end = probe.mount(state);
  ensureSyntaxTree(state, state.doc.length, 1000);
  expect(syntaxTreeAvailable(state)).toBe(true);
  expect(syntaxTree(state).length).toBeLessThan(state.doc.length);
  end(state);
  probe.mount(state);
  expect(probe.read()).toEqual(empty);
});

test("compare the last mounted parse, not the original view state or equal text", () => {
  const probe = createParserReuseSample();
  const first = indexed();
  const end = probe.mount(first);
  const changed = first.update({ changes: { from: 0, insert: "a" } }).state;
  end(changed);
  end(first);
  const another = indexed();
  probe.mount(another);
  expect(probe.read()).toEqual(empty);
  probe.mount(changed);
  expect(probe.read()).toEqual({ ...empty, trees: 1, treeHits: 1 });
});

test("retained and rebuilt parses produce distinct hit counts on remount", () => {
  const probe = createParserReuseSample();
  const state = indexed();
  probe.mount(state)(state);
  const next = state.update({ selection: { anchor: 1 } }).state;
  probe.mount(next)(next);
  const before = probe.read();
  const paused = next.update({ effects: pauseEditorParser(true) }).state;
  const rebuilt = paused.update({ effects: resumeEditorParser(paused) }).state;
  probe.mount(rebuilt);
  expect(before).toEqual({ trees: 1, treeHits: 1, indexes: 1, indexHits: 1 });
  expect(probe.read()).toEqual({ ...before, trees: 2, indexes: 2 });
});

test("overlapping views, replaced sessions and paused departures do not invent hits", () => {
  const probe = createParserReuseSample();
  const state = indexed();
  const old = probe.mount(state);
  const current = probe.mount(state);
  old(state);
  current(indexed());
  const paused = state.update({ effects: pauseEditorParser(true) }).state;
  probe.mount(state)(paused);
  probe.mount(state);
  expect(probe.read()).toEqual(empty);
});
