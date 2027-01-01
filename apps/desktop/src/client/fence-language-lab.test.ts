import { expect, test } from "bun:test";

import { ensureSyntaxTree } from "@codemirror/language";
import { classHighlighter, highlightTree } from "@lezer/highlight";
import { parser } from "@lezer/javascript";

import { editorFaultSession } from "./editor-fault";
import {
  pauseEditorParser,
  safeSourceEffects,
  switchEditorMode,
} from "./editor-mode";
import { createFenceLanguageLab, needsJavaScript } from "./fence-language-lab";
import { measure, visitJavaScriptSpans } from "./fence-measurement";
import type { FenceWorker } from "./fence-worker-client";
import {
  codeToggleTransaction,
  headingStructureReady,
} from "./heading-folding";
import { headingStructureSteps } from "./heading-structure";
import { createRawEditorState } from "./raw-buffer";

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
    visitJavaScriptSpans(tree, (...span) => actual.push(span));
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
    ["\uFEFF " + fence("42"), 0],
    [" " + fence("42"), 0],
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
    "  ~~~js\n    42\n  ~~~",
    fence("a".repeat(2048)),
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
