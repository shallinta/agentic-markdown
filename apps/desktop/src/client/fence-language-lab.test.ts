import { expect, test } from "bun:test";

import { ensureSyntaxTree } from "@codemirror/language";
import { StateEffect, type Transaction } from "@codemirror/state";
import type { DecorationSet } from "@codemirror/view";
import { parser as css } from "@lezer/css";
import { classHighlighter, highlightTree } from "@lezer/highlight";
import { parser as html } from "@lezer/html";
import { parser } from "@lezer/javascript";
import { parser as json } from "@lezer/json";
import { parser as python } from "@lezer/python";
import { parser as xml } from "@lezer/xml";
import { parser as yaml } from "@lezer/yaml";

import { cGrammar, cppGrammar } from "./cpp-grammar";
import { editorFaultSession } from "./editor-fault";
import {
  pauseEditorParser,
  safeSourceEffects,
  switchEditorMode,
} from "./editor-mode";
import { editorPermissionEffect } from "./editor-view-sync";
import { boundedFenceRows, fenceColors } from "./fence-colors";
import { fenceParser } from "./fence-grammar";
import {
  createEditingFenceHighlighting,
  createFenceLanguageLab,
  needsJavaScript,
} from "./fence-language-lab";
import { measure, visitFenceSpans } from "./fence-measurement";
import { encodeFenceSpans } from "./fence-spans";
import type { FenceWorker } from "./fence-worker-client";
import { goGrammar } from "./go-grammar";
import {
  codeToggleTransaction,
  headingStructureReady,
} from "./heading-folding";
import { headingStructureSteps } from "./heading-structure";
import { javaGrammar } from "./java-grammar";
import { createRawEditorState, rawText } from "./raw-buffer";
import { createRegionFenceSample, repaintThree } from "./region-fence-sample";
import { rustGrammar } from "./rust-grammar";
import { shellGrammar } from "./shell-grammar";

test("iterative standalone JavaScript spans match Lezer, including nested styles and unfinished expressions", () => {
  for (const text of [
    "const second = 7",
    "class A { #n = 1; f() { return this.#n++ } }",
    "async function f(n) { return obj.m(new X(n)) }",
    "`中文🙂 ${foo(1)}: ${`inner ${2}`}`",
    'let x = "a\\tb"; /* note */ /a/g.test(x)',
    "x = (5 + ; // error",
    "1+".repeat(100),
    "<".repeat(64),
  ]) {
    const tree = parser.parse(text);
    const expected: unknown[] = [];
    const actual: unknown[] = [];
    highlightTree(tree, classHighlighter, (...span) => expected.push(span));
    visitFenceSpans(tree, (...span) => actual.push(span));
    expect(actual).toEqual(expected);
  }
});

test("one dense fence followed by two keeps the full span count", () => {
  const text = "1+".repeat(1024);
  for (const blocks of [1, 2, 1, 2]) {
    const units = blocks * text.length;
    expect(measure(Array<string>(blocks).fill(text), parser)).toEqual({
      blocks,
      units,
      spans: units,
      failures: 0,
    });
  }
});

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
    "ts",
    "jsx",
    "tsx",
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
  lab: Pick<ReturnType<typeof createFenceLanguageLab>, "plugin">,
  view = editor()
) {
  // Exercise the real plugin lifecycle without a browser DOM.
  const plugin = (
    lab.plugin as unknown as {
      create(editorView: typeof view): {
        probe?: Parameters<typeof repaintThree>[0][number];
        decorations: DecorationSet;
        resume(): void;
        docViewUpdate(): void;
        update(update: {
          view: typeof view;
          focusChanged?: boolean;
          viewportChanged: boolean;
          docChanged: boolean;
          state?: typeof view.state;
          startState?: typeof view.state;
          transactions?: readonly Transaction[];
        }): void;
        destroy(): void;
      };
    }
  ).create(view);
  return {
    plugin,
    destroy: () => plugin.destroy(),
    change(
      state: typeof view.state,
      viewportChanged = false,
      focusChanged = false,
      transactions: readonly Transaction[] = []
    ) {
      const startState = view.state;
      view.state = state;
      plugin.update({
        view,
        focusChanged,
        viewportChanged,
        docChanged: !startState.doc.eq(state.doc),
        startState,
        state,
        transactions,
      });
    },
    visible(show: boolean) {
      view.visibleRanges = show ? [{ from: 6, to: 8 }] : [];
      plugin.update({
        view,
        viewportChanged: true,
        docChanged: false,
        startState: view.state,
        state: view.state,
        transactions: [],
      });
    },
  };
}

test("short folds suppress demand even when visibleRanges do not change", () => {
  for (const text of [
    "~~~js\n42\n~~~",
    "   ~~~js\n  42\n ~~~",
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
    const lab = createFenceLanguageLab(() => Promise.resolve(parser));
    const plugin = mount(lab, { ...view, state: folded });
    expect(lab.read().loads).toBe(more ? 1 : 0);
    plugin.change(state);
    expect(lab.read().active).toBe(1);
    plugin.change(folded);
    expect(lab.read().active).toBe(more ? 1 : 0);
    plugin.destroy();
  }
});

test("a late grammar can only serve the remaining alias, not a view now showing an unknown language", async () => {
  const pending = Promise.withResolvers<typeof parser>();
  const queue = controlled();
  const lab = createFenceLanguageLab(() => pending.promise, queue.defer);
  const unknown = editor("~~~javascriptx\nlet x = 1\n~~~");
  const first = mount(lab, unknown);
  expect(lab.read().loads).toBe(0);
  first.change(editor("~~~JS\n21\n~~~").state);
  const second = mount(lab, editor("~~~JaVaScRiPt title\n123\n~~~"));
  first.change(editor("~~~javascriptx\nlet x = 1\n~~~").state);
  pending.resolve(parser);
  await pending.promise;
  expect(lab.read()).toEqual({ active: 1, loads: 1, hits: 1, status: "可用" });
  expect(queue.tasks.length).toBe(1);
  queue.tasks.shift()!();
  expect(lab.parsed()).toMatchObject({ blocks: 1, units: 3 });
  first.destroy();
  second.destroy();
});

test("one in-flight load per window, no stale consumer after teardown", async () => {
  const pending = Promise.withResolvers<typeof parser>();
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
  pending.resolve(parser);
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
    return Promise.resolve(parser);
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

function controlled() {
  const tasks: (() => void)[] = [];
  let cancelled = 0;
  const defer = (task: () => void) => {
    tasks.push(task);
    return () => {
      cancelled++;
    };
  };
  return { defer, tasks, cancelled: () => cancelled };
}

const fence = (text: string) => "~~~js\n" + text + "\n~~~";
const none = { blocks: 0, units: 0, spans: 0, failures: 0 };

test("verified rows map from LF offsets, including BOM, emoji, a failed neighbour and dense code", () => {
  const code = 'const 变量 = "🙂";\n// 文字';
  const raw = "\uFEFF" + fence(code).replaceAll("\n", "\r\n");
  const state = createRawEditorState(raw);
  const from = state.doc.line(2).from;
  const spans = fenceColors(
    [
      { from: 0, to: 1 },
      { from, to: from + code.length },
    ],
    [null, ...encodeFenceSpans([code], parser)]
  );
  const actual: string[] = [];
  spans.between(0, state.doc.length, (a, b, mark) => {
    actual.push(
      state.sliceDoc(a, b) + " " + (mark.spec as { class: string }).class
    );
  });
  expect(actual).toEqual([
    "const cm-fence-color tok-keyword",
    "变量 cm-fence-color tok-variableName tok-definition",
    "= cm-fence-color tok-operator",
    '"🙂" cm-fence-color tok-string',
    "; cm-fence-color tok-punctuation",
    "// 文字 cm-fence-color tok-comment",
  ]);
  const dense = "1+".repeat(1024);
  expect(
    fenceColors(
      [
        { from: 7, to: 2055 },
        { from: 2080, to: 4128 },
      ],
      encodeFenceSpans([dense, dense], parser)
    ).size
  ).toBe(4096);
});

function workerLoader(responses: (() => void)[], requests?: string[][]) {
  return () =>
    Promise.resolve(() => {
      const worker: FenceWorker = {
        onmessage: null,
        onmessageerror: null,
        onerror: null,
        terminate() {
          worker.onmessage = null;
        },
        postMessage({ id, texts, languages }) {
          requests?.push(texts);
          const deliver = worker.onmessage!;
          responses.push(() =>
            deliver(
              new MessageEvent("message", {
                data: {
                  id,
                  ms: 1,
                  rows: encodeFenceSpans(texts, (i) => {
                    const language = languages[i];
                    if (language === "shell") return shellGrammar;
                    if (language === "go") return goGrammar;
                    if (language === "c") return cGrammar;
                    if (language === "cpp") return cppGrammar;
                    if (language === "java") return javaGrammar;
                    if (language === "rust") return rustGrammar;
                    if (language === "yaml")
                      return yaml.configure({ bufferLength: 0 });
                    if (language === "xml") return xml;
                    if (language === "html") return html;
                    if (language === "css") return css;
                    if (language === "python") return python;
                    if (language === "json") return json;
                    return fenceParser(language);
                  }),
                },
              })
            )
          );
        },
      };
      return worker;
    });
}

test("shared views keep painted, queued and running code through permission switches", async () => {
  const { attach, sent, replies, queue } = focusHarness();
  const first = attach(fence("11") + "\n\n~~~json\n22\n~~~", true);
  const second = attach("~~~json\n33\n~~~\n\n~~~ts\n44\n~~~");
  function permission(item: typeof first, readOnly: boolean) {
    const tr = item.view.state.update({
      effects: editorPermissionEffect(readOnly),
    });
    expect(tr.reconfigured).toBe(true);
    item.view.hasFocus = !readOnly;
    item.change(tr.state, false, true, [tr]);
    expect(item.view.state.readOnly).toBe(readOnly);
  }
  await Promise.resolve();
  replies.shift()!();
  expect(first.plugin.decorations.size).toBe(1);
  permission(first, true);
  permission(second, false);
  expect(first.plugin.decorations.size).toBe(1);
  while (replies.length) replies.shift()!();
  const colors = [first.plugin.decorations, second.plugin.decorations];
  expect(colors.map((marks) => marks.size)).toEqual([2, 2]);
  permission(first, false);
  permission(second, true);
  expect(first.plugin.decorations).toBe(colors[0]);
  expect(second.plugin.decorations).toBe(colors[1]);
  expect(queue.tasks).toHaveLength(0);
  expect(sent.flat().sort()).toEqual(["11", "22", "33", "44"]);
  first.destroy();
  second.destroy();
});

test("permission switches preserve the initial timer but not edited, hidden or reconfigured code", async () => {
  for (const cause of ["edit", "source", "mixed", "viewport", "fault"]) {
    const queue = controlled();
    const replies: (() => void)[] = [];
    const sent: string[][] = [];
    const [plugin] = createEditingFenceHighlighting(
      workerLoader(replies, sent),
      queue.defer,
      { waitingPerModule: 1 }
    );
    const view = {
      ...editor(fence("11")),
      update(transactions: unknown[]) {
        expect(transactions).toEqual([]);
      },
    };
    const item = mount({ plugin }, view);
    const initial = view.state.update({
      effects: editorPermissionEffect(true),
    });
    item.change(initial.state, false, false, [initial]);
    expect(queue.tasks).toHaveLength(1);
    expect(queue.cancelled()).toBe(0);
    queue.tasks.shift()!();
    await Promise.resolve();
    replies.shift()!();
    expect(item.plugin.decorations.size).toBe(1);
    if (cause === "viewport") view.visibleRanges = [];
    if (cause === "fault")
      view.state.field(editorFaultSession).fault = "parser";
    const tr = view.state.update(
      { effects: editorPermissionEffect(false) },
      cause === "edit"
        ? { changes: { from: 6, to: 8, insert: "22" } }
        : cause === "source"
          ? { effects: switchEditorMode("source") }
          : cause === "mixed"
            ? { effects: StateEffect.appendConfig.of([]) }
            : {}
    );
    item.change(tr.state, cause === "viewport", false, [tr]);
    expect(item.plugin.decorations.size).toBe(0);
    while (queue.tasks.length) queue.tasks.shift()!();
    while (replies.length) replies.shift()!();
    expect(sent.flat()).toEqual(
      cause === "edit"
        ? ["11", "22"]
        : cause === "mixed"
          ? ["11", "11"]
          : ["11"]
    );
    item.destroy();
  }
});

test("region sample counts one worker per grammar across editors and snapshots releases", async () => {
  const queue = controlled();
  const replies: (() => void)[] = [];
  const sent: string[][] = [];
  const sample = createRegionFenceSample(
    workerLoader(replies, sent),
    queue.defer
  );
  const [plugin] = sample.extension;
  function attach(code: string) {
    const view = {
      ...editor(code),
      update(transactions: unknown[]) {
        expect(transactions).toEqual([]);
      },
    };
    const mounted = mount({ plugin }, view);
    queue.tasks.shift()!();
    return mounted;
  }
  const first = attach(fence("11") + "\n\n~~~json\n22\n~~~");
  const second = attach("~~~json\n33\n~~~\n\n~~~ts\n44\n~~~");
  await Promise.resolve();
  await Promise.resolve();
  const before = sample.read();
  expect(before.javascript).toEqual({ created: 1, terminated: 0, sent: 1 });
  expect(before.json).toEqual(before.javascript);
  while (replies.length) replies.shift()!();
  expect(first.plugin.decorations.size).toBe(2);
  expect(second.plugin.decorations.size).toBe(2);
  expect(sent.flat().sort()).toEqual(["11", "22", "33", "44"]);
  first.destroy();
  const after = sample.read();
  expect(after.javascript).toEqual({ created: 1, terminated: 0, sent: 2 });
  expect(after.json).toEqual(after.javascript);
  second.destroy();
  expect(sample.read().javascript).toEqual({
    created: 1,
    terminated: 1,
    sent: 2,
  });
  expect(sample.read().json).toEqual(sample.read().javascript);
  expect(before.json.sent).toBe(1);
  expect(after.javascript.terminated).toBe(0);
});

test("region probe saturates a warm lane in one turn without a focus retry", async () => {
  const queue = controlled();
  const replies: (() => void)[] = [];
  const sent: string[][] = [];
  const sample = createRegionFenceSample(
    workerLoader(replies, sent),
    queue.defer
  );
  const [plugin] = sample.extension;
  const views = ["11", "22", "33"].map((text) => ({
    ...editor(fence(text)),
    inView: true,
    compositionStarted: false,
    update(transactions: unknown[]) {
      expect(transactions).toEqual([]);
    },
  }));
  const mounted = views.map((view) => mount({ plugin }, view));
  const probes = mounted.map((item) => item.plugin.probe!);
  const run = (group = probes) => repaintThree(group, () => sent.length);
  expect(run()).toBeUndefined();
  for (const task of queue.tasks.splice(0)) {
    task();
    await Promise.resolve();
    await Promise.resolve();
    replies.shift()!();
  }
  expect(run(probes.slice(0, 2))).toBeUndefined();
  expect(run([probes[0], probes[1], probes[1]])).toBeUndefined();
  views[2].compositionStarted = true;
  expect(run()).toBeUndefined();
  views[2].compositionStarted = false;
  views[2].inView = false;
  expect(run()).toBeUndefined();
  views[2].inView = true;
  const oldRanges = views[2].visibleRanges;
  views[2].visibleRanges = [];
  expect(run()).toBeUndefined();
  views[2].visibleRanges = oldRanges;
  expect(sent.flat()).toEqual(["11", "22", "33"]);
  const states = views.map((view) => view.state);
  for (let i = 0; i < 2; i++) {
    const receipt = run();
    expect(receipt).toEqual({ sent: 1, deferred: [3], marks: [0, 0, 0] });
    expect(run()).toBeUndefined();
    expect(queue.tasks).toHaveLength(0);
    for (let j = 0; j < 3; j++) {
      expect(replies).toHaveLength(1);
      replies.shift()!();
      await Promise.resolve();
    }
    expect(probes.map((probe) => probe.marks())).toEqual([1, 1, 1]);
    expect(receipt?.marks).toEqual([0, 0, 0]);
    expect(sent.slice(-3).flat()).toEqual(["11", "22", "33"]);
    views.forEach((view, index) => expect(view.state).toBe(states[index]));
  }
  for (const item of mounted) item.destroy();
  expect(run()).toBeUndefined();
  expect(sample.read().javascript).toEqual({
    created: 1,
    terminated: 1,
    sent: 9,
  });
});

test("region probe rejects a view lost during an earlier repaint without reviving its worker", async () => {
  for (const cause of ["destroy", "composition", "scroll", "self"]) {
    const queue = controlled();
    const replies: (() => void)[] = [];
    const sent: string[][] = [];
    const sample = createRegionFenceSample(
      workerLoader(replies, sent),
      queue.defer
    );
    const [plugin] = sample.extension;
    let interrupt: (() => void) | undefined;
    const views = ["11", "22", "33"].map((text, i) => ({
      ...editor(fence(text)),
      inView: true,
      compositionStarted: false,
      update() {
        if (i === 0) interrupt?.();
      },
    }));
    const items = views.map((view) => mount({ plugin }, view));
    for (const task of queue.tasks.splice(0)) {
      task();
      await Promise.resolve();
      await Promise.resolve();
      replies.shift()!();
    }
    interrupt = () => {
      interrupt = undefined;
      if (cause === "destroy") items[2].destroy();
      if (cause === "composition") views[2].compositionStarted = true;
      if (cause === "scroll") views[2].visibleRanges = [];
      if (cause === "self") items[0].destroy();
    };
    const probes = items.map((item) => item.plugin.probe!);
    expect(repaintThree(probes, () => sent.length)).toBeUndefined();
    while (replies.length) {
      replies.shift()!();
      await Promise.resolve();
    }
    expect(sent.slice(3).flat()).toEqual(
      cause === "self" ? ["11"] : ["11", "22"]
    );
    if (cause !== "self") items[0].destroy();
    items[1].destroy();
    if (cause !== "destroy") items[2].destroy();
    expect(sample.read().javascript.terminated).toBe(1);
  }
});

test("region probe admits exactly the window allowance and resumes both scripts on overflow", async () => {
  for (const extra of [0, 1]) {
    const queue = controlled();
    const replies: (() => void)[] = [];
    const sent: string[][] = [];
    const sample = createRegionFenceSample(
      workerLoader(replies, sent),
      queue.defer
    );
    const [plugin] = sample.extension;
    const first = '"甲📄"';
    const second = "22".padEnd(2048 - first.length + extra);
    const texts = [
      `~~~json\n${first}\n~~~\n\n~~~json\n${second}\n~~~`,
      fence("33".padEnd(2048)),
      fence("44".padEnd(2048)),
    ];
    const views = texts.map((text, i) => ({
      ...editor(text),
      inView: true,
      hasFocus: i === 0,
      update: () => undefined,
    }));
    const items = views.map((view) => mount({ plugin }, view));
    const probes = items.map((item) => item.plugin.probe!);
    for (const task of queue.tasks.splice(0)) {
      task();
      await Promise.resolve();
      await Promise.resolve();
      replies.shift()!();
    }
    for (let round = 0; round < 2; round++) {
      const start = sent.length;
      const receipt = repaintThree(probes, () => sent.length);
      expect(receipt).toEqual({
        sent: extra ? 1 : 2,
        deferred: extra ? [3] : [],
        marks: [0, 0, 0],
      });
      expect(sent.slice(start).flat().join("").length).toBe(
        extra ? 2049 : 4096
      );
      for (let i = 0; i < 3; i++) {
        replies.shift()!();
        await Promise.resolve();
      }
      expect(sent.slice(start)).toEqual(sent.slice(0, 3));
      expect(probes.map((probe) => probe.marks())).toEqual([2, 1, 1]);
      expect(replies).toHaveLength(0);
    }
    for (const item of items) item.destroy();
    expect(sample.read().json).toEqual({ created: 1, terminated: 1, sent: 3 });
    expect(sample.read().javascript).toEqual({
      created: 1,
      terminated: 1,
      sent: 6,
    });
  }
});

test("editing a busy region releases both neighbours and ignores late versions", async () => {
  // Two JSON blocks exceed the remaining window allowance by one unit.
  // Repeat with one script lane to exercise displacement of its waiting view.
  for (const language of ["json", "js"]) {
    const queue = controlled();
    const replies: (() => void)[] = [];
    const sent: string[][] = [];
    const sample = createRegionFenceSample(
      workerLoader(replies, sent),
      queue.defer
    );
    const [plugin] = sample.extension;
    const body = (text: string) => text.padEnd(2048);
    const pane = (text: string, hasFocus = false) => {
      const view = {
        ...editor(text),
        hasFocus,
        inView: true,
        update: () => undefined,
      };
      const item = mount({ plugin }, view);
      queue.tasks.shift()!();
      return { ...item, view };
    };
    const active = pane(
      `~~~${language}\n0\n~~~\n\n~~~${language}\n${body("9")}\n~~~`,
      true
    );
    const upper = pane(fence(body("11")));
    const lower = pane(fence(body("22")));
    await Promise.resolve();
    await Promise.resolve();
    const marks = () =>
      [active, upper, lower].map((item) => item.plugin.decorations.size);
    const order = () => sent.map((texts) => texts[0].trim());
    const change = (insert: string) => {
      const { state } = active.view;
      const { from, to } = state.doc.line(2);
      const tr = state.update({ changes: { from, to, insert } });
      active.view.visibleRanges = [{ from: 0, to: tr.state.doc.length }];
      active.change(tr.state, false, false, [tr]);
    };
    expect(order()).toEqual(["0"]);
    const stale = [replies.shift()!];
    change("1");
    await Promise.resolve();
    expect(order()).toEqual(["0", "11"]);
    // The expired callbacks are deliberately invoked despite cancellation.
    for (const digit of "234") change(digit);
    for (const task of queue.tasks.splice(0)) task();
    expect(queue.cancelled()).toBe(3);
    for (const digit of "567") {
      change(digit);
      await Promise.resolve();
      queue.tasks.shift()!();
    }
    expect(order()).toEqual(["0", "11"]);
    replies.shift()!();
    await Promise.resolve();
    expect(order()).toEqual(["0", "11", "7"]);
    expect(marks()).toEqual([0, 1, 0]);
    stale.push(replies.shift()!);
    change('"新"');
    await Promise.resolve();
    queue.tasks.shift()!();
    expect(order()).toEqual(["0", "11", "7", "22"]);
    replies.shift()!();
    await Promise.resolve();
    expect(marks()).toEqual([0, 1, 1]);
    expect(order()).toEqual(["0", "11", "7", "22", '"新"']);
    stale[1]();
    expect(marks()).toEqual([0, 1, 1]);
    replies.shift()!();
    expect(marks()).toEqual([2, 1, 1]);
    const latest = active.plugin.decorations;
    stale[0]();
    expect(active.plugin.decorations).toBe(latest);
    const first = latest.iter();
    expect(active.view.state.sliceDoc(first.from, first.to)).toBe('"新"');
    const style = (first.value?.spec as { class?: string } | undefined)?.class;
    expect(style).toContain("tok-string");
    expect(replies).toHaveLength(0);
    expect(queue.tasks).toHaveLength(0);
    for (const item of [active, upper, lower]) item.destroy();
    const { javascript, json } = sample.read();
    expect(javascript.sent).toBe(language === "js" ? 5 : 2);
    expect(json.sent).toBe(language === "json" ? 3 : 0);
    expect(javascript.created).toBe(language === "js" ? 3 : 1);
    expect(json.created).toBe(language === "json" ? 3 : 0);
    expect(javascript.created).toBe(javascript.terminated);
    expect(json.created).toBe(json.terminated);
  }
});

test("region probe refuses mixed grammars, unpainted blocks and a third block, and is absent from direct clients", async () => {
  const queue = controlled();
  const replies: (() => void)[] = [];
  const load = workerLoader(replies);
  const sample = createRegionFenceSample(load, queue.defer);
  const [plugin] = sample.extension;
  const items = [
    "~~~json\n1\n~~~\n\n" + fence("2"),
    fence("2") + "\n\n" + fence(" "),
    ["1", "2", "3"].map(fence).join("\n\n"),
  ].map((text) => {
    const view = { ...editor(text), inView: true, update: () => undefined };
    return mount({ plugin }, view);
  });
  for (const task of queue.tasks.splice(0)) {
    task();
    await Promise.resolve();
    await Promise.resolve();
    while (replies.length) replies.shift()!();
  }
  for (const item of items) {
    expect(item.plugin.decorations.size).toBeGreaterThan(0);
    expect(item.plugin.probe?.ready()).toBe(false);
    item.destroy();
  }
  const direct = mount({
    plugin: createEditingFenceHighlighting(load, queue.defer)[0],
  });
  expect(direct.plugin.probe).toBeUndefined();
  direct.destroy();
});

function focusHarness(waitingPerModule = 1) {
  const queue = controlled();
  const replies: (() => void)[] = [];
  const sent: string[][] = [];
  const [plugin] = createEditingFenceHighlighting(
    workerLoader(replies, sent),
    queue.defer,
    { waitingPerModule }
  );
  function attach(text: string, hasFocus = false) {
    const view = {
      ...editor(text),
      hasFocus,
      compositionStarted: false,
      update(transactions: unknown[]) {
        expect(transactions).toEqual([]);
      },
    };
    const mounted = mount({ plugin }, view);
    queue.tasks.shift()!();
    return {
      ...mounted,
      view,
      focus(next: boolean) {
        view.hasFocus = next;
        mounted.change(view.state, false, true);
      },
    };
  }
  return { attach, sent, replies, queue };
}

test("space repaints stationary views without focus or reissuing their other grammar", async () => {
  for (const painted of [true, false]) {
    const { attach, sent, replies, queue } = focusHarness();
    const first = attach(fence("1"));
    const second = attach(fence("2"));
    const third = attach(fence("3") + "\n\n~~~json\n42\n~~~");
    await Promise.resolve();
    expect(sent).toEqual([["1"], ["42"]]);
    if (painted) replies[1]();
    replies[0]();
    await Promise.resolve();
    expect(third.plugin.decorations.size).toBe(painted ? 1 : 0);
    replies[2]();
    expect(sent).toEqual([["1"], ["42"], ["2"], ["3"]]);
    replies[3]();
    if (!painted) replies[1]();
    expect(third.plugin.decorations.size).toBe(2);
    expect(queue.tasks).toHaveLength(0);
    first.destroy();
    second.destroy();
    third.destroy();
  }
});

test("space goes to the focused view first and then returns to a displaced view", async () => {
  const { attach, sent, replies, queue } = focusHarness();
  const views = ["1", "2", "3", "4"].map((n) => attach(fence(n)));
  await Promise.resolve();
  replies[0]();
  views[3].focus(true);
  await Promise.resolve();
  queue.tasks.shift()!();
  replies[1]();
  await Promise.resolve();
  replies[2]();
  replies[3]();
  expect(sent.flat()).toEqual(["1", "2", "4", "3"]);
  for (const item of views) {
    expect(item.plugin.decorations.size).toBe(1);
    item.destroy();
  }
});

test("a free queue slot cannot revive cancelled or replaced views", async () => {
  for (const stop of ["source", "destroy", "edit", "viewport", "fault"]) {
    const { attach, sent, replies, queue } = focusHarness();
    const first = attach(fence("1"));
    const second = attach(fence("2"));
    const third = attach(fence("3"));
    await Promise.resolve();
    second.destroy();
    const { state } = third.view;
    if (stop === "source")
      third.change(state.update({ effects: switchEditorMode("source") }).state);
    if (stop === "destroy") third.destroy();
    if (stop === "edit")
      third.change(
        state.update({ changes: { from: 6, to: 7, insert: "4" } }).state
      );
    if (stop === "viewport") third.visible(false);
    if (stop === "fault") state.field(editorFaultSession).fault = "parser";
    await Promise.resolve();
    replies[0]();
    await Promise.resolve();
    expect(sent.flat()).toEqual(["1"]);
    if (stop === "edit") {
      queue.tasks.shift()!();
      expect(sent.flat()).toEqual(["1", "4"]);
      replies[1]();
      expect(third.plugin.decorations.size).toBe(1);
    }
    first.destroy();
    if (stop !== "destroy") third.destroy();
  }
});

test("composition starting after admission postpones dispatch until composition ends", async () => {
  const { attach, sent, replies } = focusHarness();
  const views = ["1", "2", "3"].map((n) => attach(fence(n)));
  await Promise.resolve();
  replies[0]();
  await Promise.resolve();
  views[2].view.compositionStarted = true;
  replies[1]();
  await Promise.resolve();
  views[2].change(views[2].view.state, true);
  expect(sent.flat()).toEqual(["1", "2"]);
  views[2].view.compositionStarted = false;
  views[2].plugin.resume();
  await Promise.resolve();
  replies[2]();
  expect(sent.flat()).toEqual(["1", "2", "3"]);
  expect(views[2].plugin.decorations.size).toBe(1);
  for (const item of views) item.destroy();
});

test("space released by cancellation waits for composition without blocking another editor", async () => {
  const { attach, sent, replies } = focusHarness();
  const views = ["1", "2", "3", "4"].map((n) => attach(fence(n)));
  await Promise.resolve();
  views[2].view.compositionStarted = true;
  views[1].destroy();
  await Promise.resolve();
  replies[0]();
  replies[1]();
  expect(sent.flat()).toEqual(["1", "4"]);
  views[2].view.compositionStarted = false;
  views[2].plugin.resume();
  views[2].plugin.resume();
  await Promise.resolve();
  replies[2]();
  expect(sent.flat()).toEqual(["1", "4", "3"]);
  expect(views[2].plugin.decorations.size).toBe(1);
  for (const i of [0, 2, 3]) views[i].destroy();
});

test("focus alone retries only the missing grammar, even while the other reply is pending", async () => {
  for (const painted of [true, false]) {
    const { attach, sent, replies, queue } = focusHarness();
    const first = attach(fence("1"));
    const second = attach(fence("2"));
    const third = attach(fence("3") + "\n\n~~~json\n42\n~~~");
    await Promise.resolve();
    expect(sent).toEqual([["1"], ["42"]]);
    if (painted) replies[1]();
    third.focus(true);
    expect(queue.tasks).toHaveLength(1);
    queue.tasks.shift()!();
    expect(third.plugin.decorations.size).toBe(painted ? 1 : 0);
    replies[0]();
    expect(sent[2]).toEqual(["3"]);
    replies[2]();
    if (!painted) replies[1]();
    expect(third.plugin.decorations.size).toBe(2);
    second.focus(true);
    third.focus(false);
    queue.tasks.shift()!();
    replies[3]();
    expect(second.plugin.decorations.size).toBe(1);
    expect(sent).toEqual([["1"], ["42"], ["3"], ["2"]]);
    first.destroy();
    second.destroy();
    third.destroy();
  }
});

test("focused queued editor goes first unless blurred, with no extra job", async () => {
  for (const blur of [true, false]) {
    const { attach, sent, replies, queue } = focusHarness(2);
    const first = attach(fence("1"));
    const second = attach(fence("2"));
    const third = attach(fence("3"), true);
    await Promise.resolve();
    if (blur) third.focus(false);
    replies[0]();
    replies[1]();
    replies[2]();
    expect(sent).toEqual(blur ? [["1"], ["2"], ["3"]] : [["1"], ["3"], ["2"]]);
    expect(queue.tasks).toHaveLength(0);
    first.destroy();
    second.destroy();
    third.destroy();
  }
});

test("focus retry waits for composition end and expires on blur, source switch or destroy", async () => {
  for (const stop of ["blur", "source", "destroy", "compose"]) {
    const { attach, sent, replies, queue } = focusHarness();
    const first = attach(fence("1"));
    const second = attach(fence("2"));
    const third = attach(fence("3"));
    await Promise.resolve();
    third.focus(true);
    if (stop === "blur") third.focus(false);
    if (stop === "source")
      third.change(
        third.view.state.update({ effects: switchEditorMode("source") }).state
      );
    if (stop === "destroy") third.destroy();
    third.view.compositionStarted = stop === "compose";
    queue.tasks.shift()!(); // simulate even a cancelled callback arriving
    replies[0]();
    replies[1]();
    expect(sent).toEqual([["1"], ["2"]]);
    if (stop === "compose") {
      third.view.compositionStarted = false;
      third.plugin.resume();
      third.plugin.resume();
      expect(queue.tasks).toHaveLength(1);
      queue.tasks.shift()!();
      replies[2]();
      expect(third.plugin.decorations.size).toBe(1);
    } else expect(queue.cancelled()).toBe(1);
    if (stop !== "destroy") third.destroy();
    first.destroy();
    second.destroy();
  }
});

for (const [kind, block, marker] of [
  ["quoted", "> ~~~js\n> /* 茶🙂\n>\n> > */\n> 12\n> ~~~", "> > */"],
  [
    "nested quote with literal greater-than",
    "> > ~~~js\n>>/* 茶🙂\n> >\n>>> */\n > > 12\n>>~~~",
    ">>> */",
  ],
  [
    "indented quote with varying marker columns",
    "   >    ~~~js\n >/* 茶🙂\n>   \n  >    > */\n   >  12\n >~~~",
    "  >    > */",
  ],
  [
    "list",
    "- first\n- ~~~js\n  /* 茶🙂\n\n  > */\n  12\n  ~~~\n- last",
    "  > */",
  ],
  [
    "nested list",
    "- 1. ~~~js\n     /* 茶🙂\n\n     > */\n     12\n     ~~~",
    "     > */",
  ],
  [
    "nested quotes in nested lists",
    "1. - > > ~~~js\n     >> /* 茶🙂\n     > >\n     >>> */\n     >> 12\n     > > ~~~",
    "     >>> */",
  ],
  [
    "nested lists in explicit quotes",
    "> > 1. - ~~~js\n>>      /* 茶🙂\n> >\n  >>      > */\n> >      12\n>>      ~~~",
    "  >>      > */",
  ],
  [
    "list continuation",
    "10. 说明\n\n    ~~~js\n    /* 茶🙂\n\n    > */\n    12\n    ~~~\n11. 后文",
    "    > */",
  ],
  [
    "list with variable padding",
    "  -    说明\n\n       ~~~js\n       /* 茶🙂\n\n       > */\n       12\n       ~~~\n  - 后文",
    "       > */",
  ],
  [
    "indented list fence with a shallower closing mark",
    "- 说明\n\n     ~~~js\n  /* 茶🙂\n    \n     > */\n   12\n   ~~~\n- 后文",
    "     > */",
  ],
] as const) {
  test(`${kind} code sends one complete body, splits comments and ignores late replies in source`, async () => {
    const queue = controlled(),
      replies: (() => void)[] = [],
      sent: string[][] = [];
    const [plugin] = createEditingFenceHighlighting(
      workerLoader(replies, sent),
      queue.defer
    );
    const text = block + "\n\n" + fence("34");
    const view = { ...editor(text), update: () => undefined };
    const split = text.indexOf(marker);
    view.visibleRanges = [
      { from: split, to: split + 4 },
      { from: split + 6, to: text.length },
    ];
    const mounted = mount({ plugin }, view);
    queue.tasks.shift()!();
    await Promise.resolve();
    expect(sent).toEqual([["/* 茶🙂\n\n> */\n12", "34"]]);
    replies.shift()!();
    const marks: string[] = [];
    mounted.plugin.decorations.between(0, text.length, (from, to) => {
      marks.push(text.slice(from, to));
    });
    expect(marks).toEqual(["/* 茶🙂", "> */", "12", "34"]);
    mounted.change(
      view.state.update({ changes: { from: text.indexOf("12"), insert: "3" } })
        .state
    );
    queue.tasks.shift()!();
    await Promise.resolve();
    mounted.change(
      view.state.update({ effects: switchEditorMode("source") }).state
    );
    replies.shift()!();
    expect(mounted.plugin.decorations.size).toBe(0);
    mounted.destroy();
  });
}

test("two fences after a paragraph stay separate from the next item and a detached fence", async () => {
  const queue = controlled(),
    replies: (() => void)[] = [],
    sent: string[][] = [];
  const [plugin] = createEditingFenceHighlighting(
    workerLoader(replies, sent),
    queue.defer
  );
  const text =
    "- 说明\n  ~~~js\n  11\n  ~~~\n\n  ~~~js\n    22\n  ~~~\n- ~~~js\n  33\n  ~~~\n\n" +
    fence("44");
  const view = { ...editor(text), update: () => undefined };
  const mounted = mount({ plugin }, view);
  queue.tasks.shift()!();
  await Promise.resolve();
  expect(sent).toEqual([["11", "  22", "33", "44"]]);
  replies.shift()!();
  const marks: string[] = [];
  mounted.plugin.decorations.between(0, text.length, (from, to) => {
    marks.push(text.slice(from, to));
  });
  expect(marks).toEqual(["11", "22", "33", "44"]);
  mounted.destroy();
});

test("ordinary highlighting loads only for visible eligible bodies and rejects late colors in source", async () => {
  const queue = controlled();
  const responses: (() => void)[] = [];
  let loads = 0;
  const [plugin] = createEditingFenceHighlighting(() => {
    loads++;
    return workerLoader(responses)();
  }, queue.defer);
  for (const text of [
    "~~~javascriptX\n42\n~~~",
    "~~~js\n42",
    "> > ~~~js\n>     > 42\n> > ~~~",
    "    ~~~js\n    42\n    ~~~",
    "  ~~~js\n42\n    ~~~",
    "- > ~~~js\n      > 42\n  > ~~~",
    "   " + fence("   " + "1".repeat(4094)),
    fence("1".repeat(4097)),
  ])
    mount({ plugin }, editor(text)).destroy();

  const text = "~~~JavaScript\t标题\n2+3\n" + "1+".repeat(129) + "\n4+5\n~~~";
  const view = {
    ...editor(text),
    update(transactions: unknown[]) {
      expect(transactions).toEqual([]);
    },
  };
  const steps = headingStructureSteps(view.state);
  let next = steps.next();
  while (!next.done) next = steps.next();
  const state = view.state.update({
    effects: headingStructureReady.of(next.value),
  }).state;
  view.state = codeToggleTransaction(state, next.value.code[0])!.state;
  const active = mount({ plugin }, view);
  expect(loads).toBe(0);
  expect(queue.tasks).toHaveLength(0);
  active.change(state);
  await Promise.resolve();
  queue.tasks.shift()!();
  await Promise.resolve();
  responses.shift()!();
  expect(active.plugin.decorations.size).toBe(6);
  active.visible(false);
  view.visibleRanges = [{ from: 0, to: text.length }];
  active.change(state, true);
  queue.tasks.shift()!();
  await Promise.resolve();
  active.change(state.update({ effects: switchEditorMode("source") }).state);
  responses.shift()!();
  expect(active.plugin.decorations.size).toBe(0);
  expect(view.state.doc.toString()).toBe(text);
  active.destroy();
  mount({ plugin }, editor()).destroy();
  expect(loads).toBe(1);
});

function colorHarness(
  color: true | "reuse" | "bounded" | "lines",
  text?: string
) {
  const queue = controlled();
  const responses: (() => void)[] = [];
  const lab = createFenceLanguageLab(
    workerLoader(responses),
    queue.defer,
    color
  );
  let updates = 0;
  const view = {
    ...editor(text),
    compositionStarted: false,
    update(transactions: unknown[]) {
      expect(transactions).toEqual([]);
      updates++;
    },
  };
  if (text) {
    expect(ensureSyntaxTree(view.state, text.length, 100)).not.toBeNull();
    view.state = view.state.update({}).state;
  }
  const mounted = mount(lab, view);
  return { lab, queue, responses, mounted, view, updates: () => updates };
}

test("density counts spans intersecting each LF line, including multiline comments", () => {
  const line = "1+".repeat(128);
  const texts = [
    line + "\n\n" + line,
    "0+/*\n\n*/" + line,
    "/*\n*/" + line.slice(0, -1),
  ];
  const rows = encodeFenceSpans(texts, parser);
  expect(rows.map((row) => row!.length / 3)).toEqual([512, 259, 256]);
  const result = boundedFenceRows([...texts, ""], [...rows, null]);
  expect(result.limited).toBe(1);
  expect(result.rows).toEqual([rows[0], null, rows[2], null]);
});

test("line fallback clips both crossing comments and preserves offsets, style and input", () => {
  const top = "/* 中文🙂";
  const middle = "*/" + "1+".repeat(128) + "/*";
  const bottom = "尾部 */";
  const text = [top, middle, bottom].join("\n");
  const rows = encodeFenceSpans([text], parser);
  const original = rows[0]!.slice();
  const { rows: filtered, limited } = boundedFenceRows([text], rows, "lines");
  expect(limited).toBe(1);
  expect(rows[0]).toEqual(original);
  expect(filtered[0]).toEqual(
    Uint16Array.of(
      0,
      top.length,
      original[2],
      text.length - bottom.length,
      text.length,
      original[original.length - 1]
    )
  );
  expect(boundedFenceRows([text], rows).rows).toEqual([null]);
});

test("line fallback skips consecutive, first and last dense lines, leaving exactly 256 marks", () => {
  const edge = "1+".repeat(128);
  const dense = edge + "1";
  const text = [dense, dense, "", edge, dense].join("\n");
  const rows = encodeFenceSpans([text, edge], parser);
  const result = boundedFenceRows([text, edge, ""], [...rows, null], "lines");
  expect(result.limited).toBe(3);
  expect(result.rows[0]!.length).toBe(256 * 3);
  const start = 2 * dense.length + 3;
  for (let i = 0; i < 256; i++) {
    expect(result.rows[0]![3 * i]).toBe(start + i);
    expect(result.rows[0]![3 * i + 1]).toBe(start + i + 1);
  }
  expect(result.rows[1]).toBe(rows[1]);
  expect(result.rows[2]).toBeNull();
});

test("line fallback is invalidated on edit, stale results cannot drop restored colors", async () => {
  const text = fence("2+3\n" + "1+".repeat(128) + "1\n4+5");
  const { lab, queue, responses, mounted, view } = colorHarness("lines", text);
  await Promise.resolve();
  queue.tasks.shift()!();
  responses.shift()!();
  expect(lab.background()).toMatchObject({
    limited: 1,
    limitedUnit: "行",
    marks: 6,
    bytes: 263 * 6,
  });
  mounted.change(view.state, true);
  expect(mounted.plugin.decorations.size).toBe(6);
  queue.tasks.shift()!();
  const from = text.indexOf("1\n4");
  mounted.change(view.state.update({ changes: { from, to: from + 1 } }).state);
  expect(lab.background()).toMatchObject({ limited: 0, marks: 0 });
  queue.tasks.shift()!();
  responses.pop()!();
  expect(mounted.plugin.decorations.size).toBe(262);
  responses.shift()!();
  expect(lab.background()).toMatchObject({ limited: 0, marks: 262 });
  mounted.destroy();
});

test("bounded coloring declines a whole dense fence while keeping adjacent marks and raw counts", async () => {
  const first = fence("1+".repeat(128) + "1");
  const text = first + "\n\n" + fence("3+4");
  for (const mode of ["bounded", "reuse"] as const) {
    const { lab, queue, responses, mounted, view } = colorHarness(mode, text);
    await Promise.resolve();
    queue.tasks.shift()!();
    mounted.change(view.state.update({ selection: { anchor: 19 } }).state);
    responses.shift()!();
    expect(lab.parsed()).toMatchObject({ blocks: 2, spans: 260, failures: 0 });
    expect(lab.background()).toMatchObject({
      limited: mode === "bounded" ? 1 : 0,
      marks: mode === "bounded" ? 3 : 260,
      headOffset: 13,
    });
    if (mode === "bounded")
      expect(mounted.plugin.decorations.iter().from).toBe(first.length + 8);
    mounted.change(
      view.state.update({ changes: { from: 262, to: 263 } }).state
    );
    expect(lab.background()).toMatchObject({
      limited: 0,
      marks: 0,
      headOffset: undefined,
    });
    queue.tasks.shift()!();
    responses.shift()!();
    expect(lab.background()).toMatchObject({ limited: 0, marks: 259 });
    mounted.destroy();
  }
});

test("an all-dense batch leaves the empty view alone", async () => {
  const { lab, queue, responses, mounted, updates } = colorHarness(
    "bounded",
    fence("1+".repeat(1024))
  );
  await Promise.resolve();
  queue.tasks.shift()!();
  responses.shift()!();
  expect(lab.background()).toMatchObject({
    limited: 1,
    marks: 0,
    bytes: 12288,
  });
  expect(updates()).toBe(0);
  mounted.destroy();
});

test("all reuse variants keep eligible colors across a pure scroll", async () => {
  const first = fence("1+2");
  const text = first + "\n\n" + fence("3+4");
  for (const color of [true, "reuse", "bounded", "lines"] as const) {
    const { lab, queue, responses, mounted, view } = colorHarness(color, text);
    view.visibleRanges = [{ from: 6, to: 8 }];
    await Promise.resolve();
    queue.tasks.shift()!();
    responses.shift()!();
    const marks = () => mounted.plugin.decorations.size;
    expect(marks()).toBe(3);
    view.visibleRanges = [{ from: 0, to: text.length }];
    mounted.change(view.state, true);
    mounted.plugin.docViewUpdate();
    const kept = color === true ? 0 : 3;
    expect(marks()).toBe(kept);
    expect(lab.background()?.redraw?.scroll).toMatchObject({ before: 3, kept });
    queue.tasks.shift()!();
    responses.shift()!();
    expect(marks()).toBe(6);
    view.visibleRanges = [{ from: first.length + 2, to: text.length }];
    mounted.change(view.state, true);
    expect(marks()).toBe(kept);
    if (kept)
      expect(mounted.plugin.decorations.iter().from).toBe(first.length + 8);
    queue.tasks.shift()!();
    responses.shift()!();
    expect(marks()).toBe(3);
    mounted.change(view.state, true);
    queue.tasks.shift()!();
    const changed = view.state.update({
      changes: { from: 6, to: 7, insert: "8" },
    }).state;
    mounted.change(changed, true);
    mounted.plugin.docViewUpdate();
    if (kept)
      expect(lab.background()?.redraw?.edit).toMatchObject({
        before: kept,
        kept: 0,
      });
    else expect(lab.background()?.redraw?.edit).toBeUndefined();
    responses.shift()!();
    expect(marks()).toBe(0);
    queue.tasks.shift()!();
    responses.shift()!();
    expect(marks()).toBe(3);
    mounted.visible(false);
    expect(marks()).toBe(0);
    expect(lab.background()?.redraw).toBeUndefined();
    mounted.destroy();
  }
});

test("a deferred refresh keeps the same document's colors until a new result", async () => {
  const { queue, responses, mounted, view } = colorHarness("reuse");
  await Promise.resolve();
  queue.tasks.shift()!();
  responses.shift()!();
  mounted.change(view.state, true);
  view.compositionStarted = true;
  queue.tasks.shift()!();
  responses.shift()!();
  view.compositionStarted = false;
  mounted.plugin.resume();
  mounted.plugin.resume();
  expect(queue.tasks.length).toBe(1);
  expect(mounted.plugin.decorations.size).toBe(1);
  queue.tasks.shift()!();
  responses.shift()!();
  expect(mounted.plugin.decorations.size).toBe(1);
  mounted.destroy();
});

test("moving the batch boundary drops a still-visible but now over-budget body", async () => {
  const block = fence("1+".repeat(1024));
  const text = [block, block, block].join("\n\n");
  const { queue, responses, mounted, view } = colorHarness("reuse", text);
  view.visibleRanges = [{ from: block.length + 2, to: text.length }];
  await Promise.resolve();
  queue.tasks.shift()!();
  responses.shift()!();
  expect(mounted.plugin.decorations.size).toBe(4096);
  view.visibleRanges = [{ from: 0, to: text.length }];
  mounted.change(view.state, true);
  expect(mounted.plugin.decorations.size).toBe(2048);
  expect(mounted.plugin.decorations.iter().from).toBe(block.length + 8);
  queue.tasks.shift()!();
  responses.shift()!();
  expect(mounted.plugin.decorations.size).toBe(4096);
  expect(mounted.plugin.decorations.iter().from).toBe(6);
  mounted.destroy();
});

test("color refresh never dispatches a transaction or publishes a stale, composing or hidden batch", async () => {
  const { lab, queue, responses, mounted, view, updates } =
    colorHarness("reuse");
  await Promise.resolve();
  queue.tasks.shift()!();
  mounted.change(editor(fence("++")).state);
  queue.tasks.shift()!();
  responses.shift()!();
  expect(mounted.plugin.decorations.size).toBe(0);
  view.compositionStarted = true;
  responses.shift()!();
  expect(updates()).toBe(0);
  view.compositionStarted = false;
  mounted.plugin.resume();
  queue.tasks.shift()!();
  responses.shift()!();
  expect(updates()).toBe(1);
  expect(mounted.plugin.decorations.size).toBe(1);
  expect(lab.background()?.marks).toBe(1);
  mounted.change(
    view.state.update({ effects: switchEditorMode("source") }).state
  );
  expect(mounted.plugin.decorations.size).toBe(0);
  expect(lab.background()?.marks).toBe(0);
  mounted.change(editor().state);
  queue.tasks.shift()!();
  responses.shift()!();
  expect(updates()).toBe(2);
  mounted.visible(false);
  expect(mounted.plugin.decorations.size).toBe(0);
  mounted.destroy();
});

test("worker results belong to a view generation, even across same-length edits", async () => {
  const queue = controlled();
  const workers: FenceWorker[] = [];
  const texts: string[][] = [];
  let stopped = 0;
  const lab = createFenceLanguageLab(
    () =>
      Promise.resolve(() => {
        const stub: FenceWorker = {
          onerror: null,
          onmessage: null,
          onmessageerror: null,
          postMessage(request) {
            texts.push(request.texts);
          },
          terminate() {
            stopped++;
          },
        };
        workers.push(stub);
        return stub;
      }),
    queue.defer
  );
  const view = mount(lab);
  await Promise.resolve();
  queue.tasks.shift()!();
  const stale = workers[0].onmessage!;
  view.change(editor(fence("++")).state);
  expect(stopped).toBe(1);
  queue.tasks.shift()!();
  expect(texts).toEqual([["42"], ["++"]]);
  const deliver = (id: number) =>
    new MessageEvent("message", {
      data: { id, rows: [new Uint16Array([0, 2, 8])], ms: 12 },
    });
  stale(deliver(1));
  expect(lab.parsed()).toEqual(none);
  expect(lab.background()?.running).toBe(1);
  expect(lab.background()?.bytes).toBe(0);
  workers[1].onmessage!(deliver(2));
  expect(lab.parsed().units).toBe(2);
  expect(lab.background()?.ms).toBe(12);
  expect(lab.background()?.bytes).toBe(6);
  view.change(editor("~~~js\n++").state);
  expect(lab.background()?.bytes).toBe(0);
  queue.tasks.shift()!();
  expect(lab.read().active).toBe(1);
  expect(stopped).toBe(2);
  expect(lab.background()?.live).toBe(0);
  expect(lab.parsed()).toEqual(none);
  expect(texts).toHaveLength(2);
  view.change(editor().state);
  queue.tasks.shift()!();
  view.visible(false);
  expect(stopped).toBe(3);
  view.destroy();
});

test("BOM is not indentation and a separator LF is not code", async () => {
  const queue = controlled();
  const lab = createFenceLanguageLab(
    () => Promise.resolve(parser),
    queue.defer
  );
  expect(needsJavaScript(editor(fence("")))).toBe(false);
  for (const [text, units] of [
    ["\uFEFF~~~js\r\n42\r\n  ~~~", 2],
    ["\uFEFF " + fence("42"), 2],
    [" " + fence("42"), 2],
    ["\uFEFF   " + fence("   42"), 5],
    [fence("\n"), 1],
    [fence("\n\n"), 2],
  ] as const) {
    const view = mount(lab, editor(text));
    await Promise.resolve();
    queue.tasks.shift()!();
    expect(lab.parsed().units).toBe(units);
    view.destroy();
  }
});

test("visible short bodies keep their slots and a whole longer fence can use the balance", async () => {
  for (const [lengths, selected] of [
    [[4096], [0]],
    [
      [2049, 2047],
      [0, 1],
    ],
    [
      [2049, 2048, 2048],
      [1, 2],
    ],
    [[4096, 17], [1]],
    [[17, 4096], [0]],
    [
      [3072, 1, 2049, 2, 2049],
      [1, 2, 3],
    ],
    [
      [2049, 1, 1, 1, 1],
      [1, 2, 3, 4],
    ],
  ] as const) {
    const values = lengths.map((length, i) => String(i + 1).padEnd(length));
    const text = values.map(fence).join("\n\n");
    const view = { ...editor(text), update: () => undefined };
    expect(ensureSyntaxTree(view.state, text.length, 100)).not.toBeNull();
    view.state = view.state.update({}).state;
    const queue = controlled(),
      replies: (() => void)[] = [],
      sent: string[][] = [];
    const [plugin] = createEditingFenceHighlighting(
      workerLoader(replies, sent),
      queue.defer
    );
    const mounted = mount({ plugin }, view);
    queue.tasks.shift()!();
    await Promise.resolve();
    expect(sent).toEqual([selected.map((i) => values[i])]);
    replies.shift()!();
    expect(mounted.plugin.decorations.size).toBe(selected.length);
    if (lengths[0] === 4096 && lengths.length > 1) {
      mounted.visible(true);
      queue.tasks.shift()!();
      await Promise.resolve();
      expect(sent[1]).toEqual([values[0]]);
      replies.shift()!();
      expect(mounted.plugin.decorations.iter().from).toBe(6);
    }
    mounted.destroy();
  }
});

test("parse only unique visible whole bodies with separate block, total and count limits", async () => {
  const queue = controlled();
  const lab = createFenceLanguageLab(
    () => Promise.resolve(parser),
    queue.defer
  );
  const text = [
    fence("offscreen"),
    fence("x".repeat(2049)),
    "> ~~~js\n> 42\n> ~~~",
    "    ~~~js\n    42\n    ~~~",
    "  " + fence("a".repeat(2048)),
    fence("b".repeat(2047)),
    fence("12"),
    fence("3"),
    fence("4"),
  ].join("\n\n");
  const view = editor(text);
  expect(ensureSyntaxTree(view.state, text.length, 100)).not.toBeNull();
  view.state = view.state.update({}).state;
  view.visibleRanges = [
    {
      from: text.indexOf("x".repeat(30)),
      to: text.indexOf("a".repeat(30)) + 1,
    },
    { from: text.indexOf("a".repeat(30)) + 2, to: text.length },
  ];
  const large = mount(lab, view);
  await Promise.resolve();
  queue.tasks.shift()!();
  expect(lab.parsed()).toEqual({ ...none, blocks: 3, units: 4096, spans: 3 });
  large.destroy();
  const many = mount(lab, editor(Array(6).fill(fence("42")).join("\n\n")));
  queue.tasks.shift()!();
  expect(lab.parsed()).toEqual({ ...none, blocks: 4, units: 8, spans: 4 });
  many.destroy();
  expect(lab.parsed()).toEqual(none);
});

test("late load and cancelled timers never publish for a stale document or closed view", async () => {
  const queue = controlled();
  const pending = Promise.withResolvers<typeof parser>();
  const lab = createFenceLanguageLab(() => pending.promise, queue.defer);
  const old = mount(lab);
  old.destroy();
  const view = mount(lab);
  view.change(editor(fence("123")).state);
  pending.resolve(parser);
  await pending.promise;
  expect(queue.tasks.length).toBe(1);
  view.change(editor(fence("1234")).state);
  expect(queue.cancelled()).toBe(1);
  const stale = queue.tasks.shift()!;
  queue.tasks.shift()!();
  expect(lab.parsed().units).toBe(4);
  stale();
  expect(lab.parsed().units).toBe(4);
  view.visible(false);
  expect(lab.parsed()).toEqual(none);
  view.visible(true);
  view.destroy();
  queue.tasks.shift()!();
  expect(lab.parsed()).toEqual(none);
  expect(queue.cancelled()).toBe(2);
});

test("parser exception is local, and isolated edits or an unclosed body cannot reuse counts", async () => {
  const queue = controlled();
  let count = 0;
  const lab = createFenceLanguageLab(
    () =>
      Promise.resolve({
        parse(input) {
          if (!count++) throw new Error("local failure");
          return parser.parse(input);
        },
      }),
    queue.defer
  );
  const view = mount(
    lab,
    editor([fence("42"), fence("const ok = 1"), "~~~js\n42"].join("\n\n"))
  );
  await Promise.resolve();
  queue.tasks.shift()!();
  expect(lab.parsed()).toEqual({ blocks: 1, units: 12, spans: 4, failures: 1 });
  view.change(editor().state.update({ effects: safeSourceEffects() }).state);
  expect(lab.parsed()).toEqual(none);
  view.destroy();
});

test("indented top-level fences keep editable LF coordinates and exact token ranges", async () => {
  for (const start of [" ", "标题\n\n  ", "\uFEFF   "]) {
    const queue = controlled();
    const replies: (() => void)[] = [];
    const sent: string[][] = [];
    const [plugin] = createEditingFenceHighlighting(
      workerLoader(replies, sent),
      queue.defer
    );
    const body = "  // 中文🙂\r  \n\tconst 茶 = 42;\r\nreturn 茶;";
    const raw = start + "~~~Js 示例\r\n" + body + "\r\n   ~~~~";
    const view = {
      ...editor(raw),
      update(transactions: unknown[]) {
        expect(transactions).toEqual([]);
      },
    };
    const instance = mount({ plugin }, view);
    queue.tasks.shift()!();
    await Promise.resolve();
    replies.shift()!();
    const code = body.replace(/\r\n?/g, "\n");
    expect(sent).toEqual([[code]]);
    const first = view.state.doc.lineAt(start.length).to + 1;
    const expected: unknown[] = [];
    highlightTree(parser.parse(code), classHighlighter, (a, b, name) =>
      expected.push([first + a, first + b, "cm-fence-color " + name])
    );
    const actual: unknown[] = [];
    instance.plugin.decorations.between(
      0,
      view.state.doc.length,
      (a, b, mark) => {
        actual.push([a, b, (mark.spec as { class: string }).class]);
      }
    );
    expect(actual).toEqual(expected);
    expect(view.state.field(rawText)).toBe(raw);
    instance.change(
      view.state.update({ effects: switchEditorMode("source") }).state
    );
    expect(instance.plugin.decorations.size).toBe(0);
    instance.destroy();
  }
});

test("indent edits invalidate pending colors and count literal whitespace toward the cap", async () => {
  const queue = controlled();
  const replies: (() => void)[] = [];
  const sent: string[][] = [];
  const [plugin] = createEditingFenceHighlighting(
    workerLoader(replies, sent),
    queue.defer
  );
  const code = "   " + " ".repeat(4091) + "42";
  const raw = "   " + fence(code);
  const parsed = (state: ReturnType<typeof editor>["state"]) => {
    expect(ensureSyntaxTree(state, state.doc.length, 100)).not.toBeNull();
    return state.update({}).state;
  };
  const view = {
    ...editor(raw),
    update(transactions: unknown[]) {
      expect(transactions).toEqual([]);
    },
  };
  view.state = parsed(view.state);
  const instance = mount({ plugin }, view);
  queue.tasks.shift()!();
  await Promise.resolve();
  expect(sent).toEqual([[code]]);
  instance.change(
    view.state.update({ changes: { from: 0, insert: " " } }).state
  );
  replies.shift()!();
  expect(instance.plugin.decorations.size).toBe(0);
  expect(queue.tasks).toHaveLength(0);
  instance.change(parsed(editor(raw).state));
  queue.tasks.shift()!();
  await Promise.resolve();
  replies.shift()!();
  expect(instance.plugin.decorations.iter().from).toBe(raw.indexOf("42"));
  instance.change(
    parsed(
      view.state.update({ changes: { from: raw.indexOf("42"), insert: " " } })
        .state
    )
  );
  expect(instance.plugin.decorations.size).toBe(0);
  expect(queue.tasks).toHaveLength(0);
  instance.destroy();
});

test("ordinary editor reassigns dialects on same-length label changes without stale colors", async () => {
  const queue = controlled();
  const responses: (() => void)[] = [];
  const [plugin] = createEditingFenceHighlighting(
    workerLoader(responses),
    queue.defer
  );
  const doc = (labels: string[]) =>
    labels
      .map((label) => "~~~" + label + "\ntype Size = number;\n~~~")
      .join("\n\n");
  const text = doc(["js", "TS", "tsxx", "TypeScript 示例"]);
  const view = {
    ...editor(text),
    update() {
      return;
    },
  };
  const instance = mount({ plugin }, view);
  await Promise.resolve();
  queue.tasks.shift()!();
  await Promise.resolve();
  const changed = doc(["ts", "JS", "tsxx", "TypeScript 示例"]);
  instance.change(editor(changed).state);
  queue.tasks.shift()!();
  await Promise.resolve();
  responses.shift()!();
  expect(instance.plugin.decorations.size).toBe(0);
  responses.shift()!();
  const offsets: number[] = [];
  instance.plugin.decorations.between(
    0,
    changed.length,
    (from, to, decoration) => {
      if (
        changed.slice(from, to) === "Size" &&
        (decoration.spec as { class?: string }).class?.includes("tok-typeName")
      )
        offsets.push(from);
    }
  );
  expect(offsets).toEqual([
    changed.indexOf("Size"),
    changed.lastIndexOf("Size"),
  ]);
  expect(view.state.doc.toString()).toBe(changed);
  instance.destroy();
});

test("editor colors JSX names and TSX types without marking literal child text", async () => {
  const queue = controlled();
  const responses: (() => void)[] = [];
  const [plugin] = createEditingFenceHighlighting(
    workerLoader(responses),
    queue.defer
  );
  const text =
    '~~~JsX 示例\n<button title="你好">点我🙂</button>\n~~~\n\n~~~tsx\nconst x: User = <Card id={42} />;\n~~~';
  const view = {
    ...editor(text),
    update() {
      return;
    },
  };
  const instance = mount({ plugin }, view);
  await Promise.resolve();
  queue.tasks.shift()!();
  await Promise.resolve();
  responses.shift()!();
  const names: string[] = [];
  instance.plugin.decorations.between(
    0,
    text.length,
    (from, to, decoration) => {
      const style = (decoration.spec as { class?: string }).class;
      if (
        style?.includes("tok-typeName") ||
        style?.includes("tok-propertyName")
      )
        names.push(text.slice(from, to));
      expect(text.slice(from, to)).not.toContain("点我");
    }
  );
  expect(names).toEqual(["button", "title", "button", "User", "Card", "id"]);
  expect(view.state.doc.toString()).toBe(text);
  instance.destroy();
});

for (const [tag, code, token, moduleId] of [
  ["CsS 示例", ".card { color: #39a; }", "#39a", "css"],
  ["HtM 示例", '<b lang="zh">🙂</wrong>', "wrong", "html"],
  [
    "XmL 示例",
    '<note lang="zh"><![CDATA[<em>茶🙂</em>]]></note>',
    "<![CDATA[<em>茶🙂</em>]]>",
    "xml",
  ],
  ["YmL 示例", 'name: &demo "中文🙂"\ncopy: *demo', "*demo", "yaml"],
  ["BaSh 示例", 'echo "茶🙂"\ngit status --short', "git", "shell"],
  ["GoLang 示例", '// 说明\nfunc 你好() { println("茶🙂") }', "你好", "go"],
  ["JaVa 示例", 'class 茶 { String s = "你好🙂"; }', "茶", "java"],
  ["Rs 示例", 'fn main() { println!("茶🙂"); }', "println", "rust"],
  ["C 示例", "#include <stdio.h>\nint main(void) { return 0; }", "main", "cpp"],
  [
    "C++ 示例",
    '#include <iostream>\nint main() { std::cout << "茶🙂"; }',
    "main",
    "cpp",
  ],
] as const)
  test(
    tag + " colors survive out-of-order delivery and clear on source switch",
    async () => {
      const queue = controlled();
      const replies: (() => void)[] = [];
      const sample = createRegionFenceSample(
        workerLoader(replies),
        queue.defer
      );
      const text = [
        "~~~" + tag + "\n" + code + "\n~~~",
        "~~~py\n11\n~~~",
        "~~~js\n22\n~~~",
        "~~~json\n33\n~~~",
        "~~~css\n.extra { color: red }\n~~~",
      ].join("\n\n");
      const view = {
        ...editor(text),
        update() {
          return;
        },
      };
      const mounted = mount({ plugin: sample.extension[0] }, view);
      queue.tasks.shift()!();
      await Promise.resolve();
      await Promise.resolve();
      expect(replies).toHaveLength(4);
      for (const reply of replies.splice(0).reverse()) reply();
      const seen: string[] = [];
      mounted.plugin.decorations.between(0, text.length, (from, to) => {
        seen.push(text.slice(from, to));
      });
      expect(seen).toContain(token);
      expect(seen).not.toContain("extra");
      expect(seen.slice(-3)).toEqual(["11", "22", "33"]);
      expect(view.state.doc.toString()).toBe(text);
      mounted.change(
        view.state.update({ effects: switchEditorMode("source") }).state
      );
      expect(mounted.plugin.decorations.size).toBe(0);
      mounted.destroy();
      for (const [id, count] of Object.entries(sample.read())) {
        const n = [moduleId, "python", "javascript", "json"].includes(id)
          ? 1
          : 0;
        expect(count).toEqual({ created: n, terminated: n, sent: n });
      }
    }
  );

test("Python aliases share one load in a mixed editor and late colors stay out of source", async () => {
  const queue = controlled();
  const replies: (() => void)[] = [];
  const loads: string[] = [];
  const [plugin] = createEditingFenceHighlighting((id) => {
    loads.push(id);
    return workerLoader(replies)();
  }, queue.defer);
  const text = ["py", "json", "js", "PyThOn 标签", "py"]
    .map((tag, i) => "~~~" + tag + "\n" + (i + 1) + "\n~~~")
    .join("\n\n");
  const view = {
    ...editor(text),
    update() {
      return;
    },
  };
  const mounted = mount({ plugin }, view);
  queue.tasks.shift()!();
  await Promise.resolve();
  expect(loads).toEqual(["python", "json", "javascript"]);
  for (const reply of replies.splice(0).reverse()) reply();
  const seen: string[] = [];
  mounted.plugin.decorations.between(0, text.length, (from, to) => {
    seen.push(text.slice(from, to));
  });
  expect(seen).toEqual(["1", "2", "3", "4"]);
  mounted.visible(false);
  view.visibleRanges = [{ from: 0, to: text.length }];
  mounted.change(view.state, true);
  queue.tasks.shift()!();
  expect(replies).toHaveLength(3);
  expect(loads).toHaveLength(3);
  mounted.change(
    view.state.update({ effects: switchEditorMode("source") }).state
  );
  for (const reply of replies) reply();
  expect(mounted.plugin.decorations.size).toBe(0);
  mounted.destroy();
});

test("ordinary editor isolates JSON loading, uses one shared batch and drops obsolete replies", async () => {
  const queue = controlled();
  const replies: (() => void)[] = [];
  const loads: string[] = [];
  const [plugin] = createEditingFenceHighlighting((id) => {
    loads.push(id);
    return workerLoader(replies)();
  }, queue.defer);
  const text = ["json", "js", "JSON 标题", "js", "json"]
    .map((tag, i) => "~~~" + tag + "\n" + (i + 1) + "\n~~~")
    .join("\n\n");
  const view = {
    ...editor(text),
    update() {
      return;
    },
  };
  const mounted = mount({ plugin }, view);
  queue.tasks.shift()!();
  await Promise.resolve();
  expect(loads).toEqual(["json", "javascript"]);
  const numbers = () => {
    const seen: string[] = [];
    mounted.plugin.decorations.between(0, text.length, (from, to) => {
      seen.push(text.slice(from, to));
    });
    return seen;
  };
  replies.pop()!();
  expect(numbers()).toEqual(["2", "4"]);
  replies.shift()!();
  expect(numbers()).toEqual(["1", "2", "3", "4"]);
  mounted.visible(false);
  view.visibleRanges = [{ from: 0, to: text.length }];
  mounted.change(view.state, true);
  queue.tasks.shift()!();
  expect(replies).toHaveLength(2);
  expect(loads).toEqual(["json", "javascript"]);
  mounted.change(
    view.state.update({ effects: switchEditorMode("source") }).state
  );
  for (const respond of replies) respond();
  expect(numbers()).toEqual([]);
  mounted.destroy();
});

test("viewport expansion reuses either completed module and retries only a failed neighbour", async () => {
  for (const first of ["json", "js"]) {
    const queue = controlled();
    const replies: (() => void)[] = [];
    let fail = false;
    const [plugin] = createEditingFenceHighlighting(
      () =>
        Promise.resolve(() => {
          const worker: FenceWorker = {
            onmessage: null,
            onerror: null,
            onmessageerror: null,
            terminate() {
              return;
            },
            postMessage({ id, texts }) {
              const send = worker.onmessage!;
              replies.push(() =>
                send(
                  new MessageEvent("message", {
                    data: {
                      id,
                      ms: 1,
                      rows: texts.map(() =>
                        fail ? null : new Uint16Array([0, 1, 0])
                      ),
                    },
                  })
                )
              );
            },
          };
          return worker;
        }),
      queue.defer
    );
    const text =
      "~~~" +
      first +
      "\n4\n~~~\n\n~~~" +
      (first === "json" ? "js" : "json") +
      "\n7\n~~~";
    const view = {
      ...editor(text),
      visibleRanges: [{ from: 0, to: text.indexOf("\n\n") }],
      update() {
        return;
      },
    };
    const mounted = mount({ plugin }, view);
    const colors = () => {
      const result: string[] = [];
      mounted.plugin.decorations.between(0, text.length, (a, b) => {
        result.push(text.slice(a, b));
      });
      return result;
    };
    queue.tasks.shift()!();
    await Promise.resolve();
    replies.shift()!();
    expect(colors()).toEqual(["4"]);
    view.visibleRanges = [{ from: 0, to: text.length }];
    mounted.change(view.state, true);
    queue.tasks.shift()!();
    await Promise.resolve();
    expect(replies).toHaveLength(1);
    fail = true;
    replies.shift()!();
    expect(colors()).toEqual(["4"]);
    fail = false;
    mounted.change(view.state, true);
    queue.tasks.shift()!();
    expect(replies).toHaveLength(1);
    replies.shift()!();
    expect(colors()).toEqual(["4", "7"]);
    mounted.destroy();
  }
});

test("overlapping scroll batches parse only new blocks, even in a shared grammar", async () => {
  const queue = controlled();
  const replies: (() => void)[] = [];
  const requests: string[][] = [];
  const [plugin] = createEditingFenceHighlighting(
    workerLoader(replies, requests),
    queue.defer
  );
  const text = [
    fence("11"),
    fence("22"),
    "~~~ts\n33\n~~~",
    "~~~json\n44\n~~~",
  ].join("\n\n");
  const second = text.indexOf("22"),
    third = text.indexOf("33");
  const view = {
    ...editor(text),
    visibleRanges: [{ from: 0, to: third }],
    update() {
      return;
    },
  };
  const m = mount({ plugin }, view);
  const scroll = (from: number, to: number) => {
    view.visibleRanges = [{ from, to }];
    m.change(view.state, true);
  };
  const colors = () => {
    const values: string[] = [];
    m.plugin.decorations.between(0, text.length, (from, to) => {
      values.push(view.state.sliceDoc(from, to));
    });
    return values;
  };
  queue.tasks.shift()!();
  await Promise.resolve();
  replies.shift()!();
  expect(colors()).toEqual(["11", "22"]);
  scroll(second, text.length);
  expect(colors()).toEqual(["22"]);
  queue.tasks.shift()!();
  await Promise.resolve();
  expect(requests).toEqual([["11", "22"], ["33"], ["44"]]);
  replies.pop()!();
  expect(colors()).toEqual(["22", "44"]);
  replies.shift()!();
  expect(colors()).toEqual(["22", "33", "44"]);
  scroll(second, third);
  expect(colors()).toEqual(["22"]);
  expect(queue.tasks).toHaveLength(0);
  scroll(0, third);
  queue.tasks.shift()!();
  expect(requests[requests.length - 1]).toEqual(["11"]);
  replies.shift()!();
  expect(colors()).toEqual(["11", "22"]);
  m.change(
    view.state.update({
      changes: { from: second, to: second + 2, insert: "55" },
    }).state
  );
  expect(colors()).toEqual([]);
  queue.tasks.shift()!();
  expect(requests[requests.length - 1]).toEqual(["11", "55"]);
  replies.shift()!();
  expect(colors()).toEqual(["11", "55"]);
  m.destroy();
});

test("completed empty and density-limited rows still consume the full batch budget", async () => {
  const queue = controlled();
  const replies: (() => void)[] = [];
  const requests: string[][] = [];
  const [plugin] = createEditingFenceHighlighting(
    workerLoader(replies, requests),
    queue.defer
  );
  const plain = " ".repeat(2048),
    dense = "1+".repeat(1024);
  const text = [fence(plain), fence(dense), fence("33")].join("\n\n");
  const view = {
    ...editor(text),
    visibleRanges: [{ from: 0, to: text.indexOf("33") }],
    update() {
      return;
    },
  };
  expect(ensureSyntaxTree(view.state, text.length, 100)).not.toBeNull();
  view.state = view.state.update({}).state;
  const m = mount({ plugin }, view);
  queue.tasks.shift()!();
  await Promise.resolve();
  replies.shift()!();
  expect(requests).toEqual([[plain, dense]]);
  expect(m.plugin.decorations.size).toBe(0);
  view.visibleRanges = [{ from: 0, to: text.length }];
  m.change(view.state, true);
  expect(queue.tasks).toHaveLength(0);
  view.visibleRanges[0].from = text.indexOf(dense);
  m.change(view.state, true);
  queue.tasks.shift()!();
  expect(requests[requests.length - 1]).toEqual(["33"]);
  replies.shift()!();
  expect(m.plugin.decorations.size).toBe(1);
  view.visibleRanges[0].from = 0;
  m.change(view.state, true);
  expect(m.plugin.decorations.size).toBe(0);
  queue.tasks.shift()!();
  expect(requests[requests.length - 1]).toEqual([plain]);
  m.destroy();
  replies.shift()!();
  expect(m.plugin.decorations.size).toBe(0);
});

test("composition retry does not blink a still visible mixed fence", async () => {
  const queue = controlled();
  const replies: (() => void)[] = [];
  const [plugin] = createEditingFenceHighlighting(
    workerLoader(replies),
    queue.defer
  );
  const view = {
    ...editor("~~~json\n42\n~~~\n\n~~~js\n7\n~~~"),
    compositionStarted: true,
    update() {
      return;
    },
  };
  const m = mount({ plugin }, view);
  queue.tasks.shift()!();
  await Promise.resolve();
  replies.shift()!();
  expect(m.plugin.decorations.size).toBe(0);
  view.compositionStarted = false;
  m.plugin.resume();
  replies.shift()!();
  expect(m.plugin.decorations.size).toBe(2);
  queue.tasks.shift()!();
  expect(replies).toHaveLength(0);
  expect(m.plugin.decorations.size).toBe(2);
  m.destroy();
});

test("two composition ends share a single scheduled retry for a mixed batch", async () => {
  const queue = controlled();
  const replies: (() => void)[] = [];
  const [plugin] = createEditingFenceHighlighting(
    workerLoader(replies),
    queue.defer
  );
  const view = {
    ...editor("~~~json\n42\n~~~\n\n~~~js\n7\n~~~"),
    compositionStarted: false,
    update() {
      return;
    },
  };
  const m = mount({ plugin }, view);
  queue.tasks.shift()!();
  await Promise.resolve();
  for (const send of replies.splice(0)) {
    view.compositionStarted = true;
    send();
    view.compositionStarted = false;
    m.plugin.resume();
  }
  expect(queue.tasks).toHaveLength(1);
  expect(m.plugin.decorations.size).toBe(0);
  queue.tasks.shift()!();
  for (const send of replies) send();
  expect(m.plugin.decorations.size).toBe(2);
  m.destroy();
});

test("scrolling within a mixed batch preserves timers and real workers until the view leaves", async () => {
  const queue = controlled();
  const stats = { imports: 0, created: 0, sent: 0, stopped: 0 };
  const [plugin] = createEditingFenceHighlighting((id) => {
    stats.imports++;
    return Promise.resolve(() => {
      const worker = new Worker(
        new URL(
          id === "json" ? "./json-fence.worker.ts" : "./fence-parser.worker.ts",
          import.meta.url
        )
      );
      stats.created++;
      const send = worker.postMessage.bind(worker);
      const stop = worker.terminate.bind(worker);
      worker.postMessage = (request: unknown) => {
        stats.sent++;
        send(request);
      };
      worker.terminate = () => {
        stats.stopped++;
        stop();
      };
      return worker;
    });
  }, queue.defer);
  const text = "~~~json\n42\n~~~\n\n~~~js\n7\n~~~";
  const painted = Promise.withResolvers<void>();
  const view = {
    ...editor(text),
    update() {
      scroll();
      if (mounted.plugin.decorations.size === 2) painted.resolve();
    },
  };
  const mounted = mount({ plugin }, view);
  function scroll() {
    for (let i = 0; i < 20; i++) {
      view.visibleRanges = [{ from: i % 5, to: text.length - (i % 3) }];
      mounted.change(view.state, true);
    }
  }
  try {
    scroll();
    expect(queue.tasks).toHaveLength(1);
    queue.tasks.shift()!();
    scroll();
    await Promise.resolve();
    scroll();
    await painted.promise;
    scroll();
    expect(queue.tasks).toHaveLength(0);
    expect(stats).toEqual({ imports: 2, created: 2, sent: 2, stopped: 0 });
    view.visibleRanges = [{ from: 0, to: text.indexOf("~~~js\n") }];
    mounted.change(view.state, true);
    expect(stats.stopped).toBe(1);
    expect(mounted.plugin.decorations.size).toBe(1);
    expect(queue.tasks).toHaveLength(0);
    expect(stats).toEqual({ imports: 2, created: 2, sent: 2, stopped: 1 });
    mounted.visible(false);
    expect(stats.stopped).toBe(2);
    expect(mounted.plugin.decorations.size).toBe(0);
  } finally {
    mounted.destroy();
  }
  const second = mount({ plugin }, editor(text));
  queue.tasks.shift()!();
  second.destroy();
  expect(stats).toEqual({ imports: 2, created: 4, sent: 4, stopped: 4 });
});

test("an unchanged visible batch retries failed imports, workers and parser rows", async () => {
  const queue = controlled();
  const replies: (() => void)[] = [];
  let loads = 0,
    starts = 0;
  const [plugin] = createEditingFenceHighlighting(() => {
    if (++loads === 1) throw new Error("unavailable");
    if (loads === 2) return Promise.reject(new Error("missing"));
    return Promise.resolve((): FenceWorker => {
      if (++starts === 1) throw new Error("worker failed");
      return {
        onmessage: null,
        onerror: null,
        onmessageerror: null,
        terminate() {
          return;
        },
        postMessage({ id }) {
          const send = this.onmessage!;
          replies.push(() =>
            send(
              new MessageEvent("message", {
                data: {
                  id,
                  ms: 1,
                  rows: [id === 2 ? null : new Uint16Array([0, 2, 0])],
                },
              })
            )
          );
        },
      };
    });
  }, queue.defer);
  const view = {
    ...editor(),
    update() {
      return;
    },
  };
  const mounted = mount({ plugin }, view);
  for (let i = 0; i < 5; i++) {
    expect(queue.tasks).toHaveLength(1);
    queue.tasks.shift()!();
    await Promise.resolve();
    replies.shift()?.();
    mounted.change(view.state, true);
  }
  expect(queue.tasks).toHaveLength(0);
  expect(mounted.plugin.decorations.size).toBe(1);
  expect(loads).toBe(3);
  expect(starts).toBe(2);
  mounted.destroy();
});

test("failed editor blocks stay stopped across remount, but equal-length edits can recover", async () => {
  const queue = controlled();
  const requests: string[][] = [];
  const [plugin] = createEditingFenceHighlighting(
    () =>
      Promise.resolve(() => {
        const worker: FenceWorker = {
          onerror: null,
          onmessage: null,
          onmessageerror: null,
          terminate() {
            return;
          },
          postMessage({ id, texts }) {
            requests.push(texts);
            this.onmessage!(
              new MessageEvent("message", {
                data: {
                  id,
                  ms: 1,
                  rows: texts.map((value) =>
                    value === "42" ? null : new Uint16Array([0, 2, 0])
                  ),
                },
              })
            );
          },
        };
        return worker;
      }),
    queue.defer
  );
  const view = {
    ...editor(fence("42") + "\n\n" + fence("11")),
    update() {
      return;
    },
  };
  let mounted = mount({ plugin }, view);
  const drain = async () => {
    queue.tasks.shift()!();
    await Promise.resolve();
  };
  for (let i = 0; i < 3; i++) {
    await drain();
    mounted.change(view.state, true);
  }
  expect(queue.tasks).toHaveLength(0);
  expect(mounted.plugin.decorations.size).toBe(1);
  mounted.destroy();
  mounted = mount({ plugin }, view);
  await drain();
  expect(requests).toEqual([["42", "11"], ["42"], ["42"], ["11"]]);
  mounted.change(
    view.state.update({ changes: { from: 6, to: 8, insert: "73" } }).state
  );
  await drain();
  expect(requests[requests.length - 1]).toEqual(["73", "11"]);
  expect(mounted.plugin.decorations.size).toBe(2);
  mounted.destroy();
});

test("a failed JSON load never restarts a pending JS import or parse on scroll", async () => {
  const queue = controlled();
  const replies: (() => void)[] = [];
  const js = Promise.withResolvers<() => FenceWorker>();
  let loads = 0;
  const [plugin] = createEditingFenceHighlighting((id) => {
    if (id === "javascript") return js.promise;
    if (++loads === 1) throw new Error("missing JSON");
    return workerLoader(replies)();
  }, queue.defer);
  const view = {
    ...editor("~~~json\n42\n~~~\n\n~~~js\n7\n~~~"),
    update() {
      return;
    },
  };
  const mounted = mount({ plugin }, view);
  const scroll = () => {
    for (let i = 0; i < 4; i++) {
      view.visibleRanges[0].from = i % 2;
      mounted.change(view.state, true);
    }
    expect(queue.tasks).toHaveLength(0);
  };
  queue.tasks.shift()!();
  scroll();
  js.resolve(await workerLoader(replies)());
  await js.promise;
  scroll();
  expect(replies).toHaveLength(1);
  replies.shift()!();
  expect(mounted.plugin.decorations.size).toBe(1);
  mounted.change(view.state, true);
  queue.tasks.shift()!();
  await Promise.resolve();
  expect(loads).toBe(2);
  for (const reply of replies) reply();
  expect(mounted.plugin.decorations.size).toBe(2);
  mounted.destroy();
});

test("editor retains just the unchanged grammar across the scroll delay", async () => {
  for (const early of [true, false]) {
    const queue = controlled();
    const replies: (() => void)[] = [];
    const requests: string[][] = [];
    const [plugin] = createEditingFenceHighlighting(
      workerLoader(replies, requests),
      queue.defer
    );
    const text = [fence("11"), "~~~json\n22\n~~~", fence("33")].join("\n\n");
    const view = {
      ...editor(text),
      visibleRanges: [{ from: 0, to: text.indexOf("33") }],
      update() {
        return;
      },
    };
    const m = mount({ plugin }, view);
    queue.tasks.shift()!();
    await Promise.resolve();
    const colors = () => {
      const values: string[] = [];
      m.plugin.decorations.between(0, text.length, (from, to) => {
        values.push(text.slice(from, to));
      });
      return values;
    };
    view.visibleRanges = [{ from: text.indexOf("22"), to: text.length }];
    m.change(view.state, true);
    replies.shift()!();
    const jsonReply = replies.shift()!;
    if (early) jsonReply();
    expect(colors()).toEqual([]);
    queue.tasks.shift()!();
    expect(requests).toEqual([["11"], ["22"], ["33"]]);
    expect(colors()).toEqual(early ? ["22"] : []);
    replies.shift()!();
    if (!early) jsonReply();
    expect(colors()).toEqual(["22", "33"]);
    m.destroy();
  }
});

test("editor discards a parked response on edit, source mode, leaving or destroy", async () => {
  for (const reason of ["edit", "source", "leave", "destroy"]) {
    const queue = controlled();
    const replies: (() => void)[] = [];
    const requests: string[][] = [];
    const [plugin] = createEditingFenceHighlighting(
      workerLoader(replies, requests),
      queue.defer
    );
    const text = "~~~json\n22\n~~~\n\n" + fence("33");
    const view = {
      ...editor(text),
      visibleRanges: [{ from: 0, to: text.indexOf("33") }],
      update() {
        return;
      },
    };
    const m = mount({ plugin }, view);
    queue.tasks.shift()!();
    await Promise.resolve();
    view.visibleRanges = [{ from: 0, to: text.length }];
    m.change(view.state, true);
    replies.shift()!();
    if (reason === "edit")
      m.change(
        view.state.update({
          changes: { from: text.indexOf("33"), insert: "4" },
        }).state
      );
    if (reason === "source")
      m.change(
        view.state.update({ effects: switchEditorMode("source") }).state
      );
    if (reason === "leave") m.visible(false);
    if (reason === "destroy") m.destroy();
    for (const run of queue.tasks.splice(0)) run();
    await Promise.resolve();
    expect(m.plugin.decorations.size).toBe(0);
    expect(requests.filter(([t]) => t === "22")).toHaveLength(
      reason === "edit" ? 2 : 1
    );
    if (reason !== "destroy") m.destroy();
    for (const respond of replies) respond();
    expect(m.plugin.decorations.size).toBe(0);
  }
});

test("a stopped row cannot cause the editor to restart a healthy pending sibling", async () => {
  const queue = controlled();
  const sent: string[][] = [];
  const replies: (() => void)[] = [];
  const [plugin] = createEditingFenceHighlighting(
    () =>
      Promise.resolve((): FenceWorker => ({
        onmessage: null,
        onerror: null,
        onmessageerror: null,
        terminate() {
          return;
        },
        postMessage({ id, texts }) {
          const reply = this.onmessage!;
          sent.push(texts);
          replies.push(() =>
            reply(
              new MessageEvent("message", {
                data: {
                  id,
                  ms: 1,
                  rows: texts.map((t) =>
                    t === "11" ? null : new Uint16Array([0, 2, 0])
                  ),
                },
              })
            )
          );
        },
      })),
    queue.defer
  );
  const text = [fence("11"), "~~~ts\n22\n~~~", "~~~json\n33\n~~~"].join("\n\n");
  const view = {
    ...editor(text),
    visibleRanges: [{ from: 0, to: text.indexOf("22") }],
    update() {
      return;
    },
  };
  const m = mount({ plugin }, view);
  for (let i = 0; i < 3; i++) {
    if (i) m.change(view.state, true);
    queue.tasks.shift()!();
    await Promise.resolve();
    replies.shift()!();
  }
  for (let i = 0; i < 7; i++) {
    view.visibleRanges[0].to = i % 2 ? text.length : text.indexOf("33");
    m.change(view.state, true);
    queue.tasks.shift()!();
    await Promise.resolve();
  }
  expect(sent.filter((batch) => batch.includes("11"))).toHaveLength(3);
  expect(sent.filter((batch) => batch.includes("22"))).toHaveLength(1);
  for (const reply of replies) reply();
  expect(m.plugin.decorations.size).toBe(1);
  m.destroy();
});
