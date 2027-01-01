import { expect, test } from "bun:test";

import { undoDepth } from "@codemirror/commands";
import {
  ensureSyntaxTree,
  language,
  syntaxTree,
  foldedRanges,
} from "@codemirror/language";
import type { EditorState } from "@codemirror/state";

import { MAX_IMAGE_CACHE_BYTES } from "../shared/local-images";
import { analyzeTextFidelity } from "../shared/text-fidelity";

import {
  asyncMarkdownSession,
  setMarkdownWorkerFactory,
  type MarkdownWorker,
} from "./async-markdown";
import { createDocumentController } from "./documents";
import { createEditingImagePool } from "./editing-image-pool";
import { editingImageField, editingImagesEffect } from "./editing-images";
import { editorFaultSession, reportEditorFault } from "./editor-fault";
import { restartParserForFaultTest } from "./editor-mode";
import { prepareEditorViewState } from "./editor-view-sync";
import { headingToggleTransaction } from "./heading-folding";
import {
  headingStructureState,
  headingStructureReady,
  headingStructureSteps,
} from "./heading-structure";
import { summarizeImages } from "./image-summary";
import { MARKDOWN_DERIVED_TOTAL_BUDGET as limit } from "./markdown-cache-cost";
import { measureMarkdownTrees } from "./markdown-tree-inventory";
import type { MarkdownParseResponse } from "./markdown-tree-wire";
import {
  createParserDecisions,
  parserCostChanged,
  trimLabParsers,
} from "./parser-retention-lab";
import { createMainParserLab } from "./parser-reuse-sample";
import { createRawEditorState, rawText } from "./raw-buffer";
import { createSharedEditingImageBudget } from "./shared-editing-image-budget";

const body = "# 标题\n\n中文 **粗体**\n\n# 末尾\n\n结束";
function setup(
  bytes?: number,
  first = body,
  guard = true,
  parserDecisions?: ReturnType<typeof createParserDecisions>,
  parserGraceLab: boolean | "multi" = false,
  second = body,
  third = body,
  imageBudgetLab?: Pick<
    ReturnType<typeof createSharedEditingImageBudget>,
    "remainingLiveBytes" | "onGrowth"
  >
) {
  const docs = [first, second, third].map((text, i) => ({
    documentId: crypto.randomUUID(),
    handle: crypto.randomUUID(),
    fileName: i + ".md",
    revision: 1,
    hash: "a".repeat(64),
    text,
    byteLength: new TextEncoder().encode(text).length,
    fidelity: analyzeTextFidelity(text),
    writeCapability: { writable: true, reason: "writable" },
  }));
  let index = 0;
  const c = createDocumentController(
    {
      selectDocument: (req) =>
        Promise.resolve({ ...req, ok: true, snapshot: docs[index++] }),
      readDocument: (req) =>
        Promise.resolve({
          ...req,
          ok: true,
          snapshot: docs.find((d) => d.handle === req.handle),
        }),
      cancelDocument: () => Promise.resolve(null),
      releaseDocument: () => Promise.resolve(null),
    },
    () => Promise.resolve(true),
    undefined,
    undefined,
    {
      activeDocumentInputOnly: guard,
      imageBudgetLab,
      parserRetentionLabBytes: bytes,
      parserDecisions,
      parserGraceLab,
    }
  );
  const [a, b, d] = docs.map((x) => x.documentId);
  const state = (id: string) => c.getEditor(id)!.state;
  return { a, b, d, c, state };
}
function cost(s: EditorState) {
  const m = measureMarkdownTrees(
    new Map([["x", { state: s }]]),
    () => "active"
  );
  return m.accountedBytes + m.indexBytesByRole.active;
}
function index(s: EditorState) {
  const it = headingStructureSteps(s);
  let step = it.next();
  while (!step.done) step = it.next();
  return headingStructureReady.of(step.value);
}

function retain(s: EditorState, bytes: number, memo: WeakMap<object, number>) {
  return trimLabParsers(
    new Map([["tab", { state: s }]]),
    ["tab"],
    () => false,
    bytes,
    () => undefined,
    memo
  );
}

test("estimates follow tree and index identity, not selection or editor state", () => {
  const memo = new WeakMap<object, number>();
  const original = createRawEditorState(body);
  const tree = syntaxTree(original);
  const bytes = cost(original);
  expect(retain(original, bytes, memo)).toBe(true);
  expect(memo.get(tree)).toBe(bytes);
  const indexed = original.update({ effects: index(original) }).state;
  const total = cost(indexed);
  expect(total).toBeGreaterThan(bytes);
  expect(retain(indexed, total - 1, memo)).toBe(false);
  expect(memo.get(indexed.field(headingStructureState)!)).toBe(total);
  const moved = indexed.update({ selection: { anchor: 2 } }).state;
  expect(retain(moved, total, memo)).toBe(true);
  const edited = moved.update({
    changes: { from: 0, insert: "# 新增\n\n" },
  }).state;
  expect(syntaxTree(edited)).not.toBe(tree);
  expect(retain(edited, cost(edited), memo)).toBe(true);
  expect(memo.get(syntaxTree(edited))).toBe(cost(edited));
  expect(memo.get(tree)).toBe(bytes);
  reportEditorFault(original.field(editorFaultSession), "parser");
  expect(retain(original, bytes, memo)).toBe(false);
});

test("an independently retained worker root bypasses the memo without poisoning it", () => {
  const memo = new WeakMap<object, number>();
  const s = createRawEditorState(body);
  const bytes = cost(s);
  const other = syntaxTree(createRawEditorState("# 独立结果"));
  const session = s.field(asyncMarkdownSession);
  let held: typeof other | undefined;
  Object.defineProperty(session, "retainedTree", { get: () => held });
  expect(retain(s, bytes, memo)).toBe(true);
  held = other;
  expect(cost(s)).toBeGreaterThan(bytes);
  expect(retain(s, bytes, memo)).toBe(false);
  expect(retain(s, cost(s), memo)).toBe(true);
  expect(memo.get(syntaxTree(s))).toBe(bytes);
  held = undefined;
  expect(retain(s, bytes, memo)).toBe(true);
});

test("the same estimate is charged per tab and never fixes retention priority", () => {
  const s = createRawEditorState(body);
  const memo = new WeakMap<object, number>();
  const entries = new Map(["a", "b", "c"].map((id) => [id, { state: s }]));
  for (const order of [
    ["b", "a"],
    ["a", "b"],
  ]) {
    const paused: string[] = [];
    trimLabParsers(
      entries,
      order,
      (id) => id === "c",
      cost(s) * 2,
      (id) => paused.push(id),
      memo
    );
    expect(paused).toEqual([order[1]]);
  }
});

test("three round trips reuse all six trees and indexes only in the isolated controller", async () => {
  for (const budget of [undefined, limit]) {
    const { a, b, c, state } = setup(budget);
    try {
      await c.select();
      const s = state(a);
      expect(
        c.updateEditor(
          a,
          s.update({
            changes: { from: s.doc.length, insert: "草稿" },
            selection: { anchor: 2, head: 4 },
            userEvent: "input.type",
          })
        )
      ).toBe(true);
      c.toggleSourceMode();
      expect(
        c.updateEditor(a, state(a).update({ effects: index(state(a)) }))
      ).toBe(true);
      const section = state(a).field(headingStructureState)!.sections[0];
      expect(
        c.updateEditor(a, headingToggleTransaction(state(a), section)!)
      ).toBe(true);
      const before = c.getEditor(a)!;
      const stale = before.state.update({
        changes: { from: 0, insert: "旧交易" },
      });
      c.registerEditorScroll(a, () => undefined).savePosition(
        before.state,
        167
      );
      await c.select();
      expect(c.updateEditor(a, stale)).toBe(false);
      expect(
        c.updateEditor(
          a,
          state(a).update({ changes: { from: 0, insert: "后台写入" } })
        )
      ).toBe(false);
      expect(
        c.updateEditor(b, state(b).update({ effects: index(state(b)) }))
      ).toBe(true);
      const refs = new Map([
        [a, before.state],
        [b, state(b)],
      ]);
      let hits = 0,
        indices = 0;
      for (let i = 0; i < 3; i++)
        for (const id of [a, b]) {
          const old = refs.get(id)!;
          c.activateTab(id);
          const current = state(id);
          expect(current).not.toBe(old);
          if (syntaxTree(current) === syntaxTree(old)) hits++;
          if (
            current.field(headingStructureState) &&
            current.field(headingStructureState) ===
              old.field(headingStructureState)
          )
            indices++;
          if (!current.field(headingStructureState))
            expect(
              c.updateEditor(id, current.update({ effects: index(current) }))
            ).toBe(true);
          refs.set(id, state(id));
          expect(c.getEditor(a)!.revision).toBe(before.revision);
          expect(state(a).doc).toBe(before.state.doc);
          expect(state(a).selection.eq(before.state.selection)).toBe(true);
          expect(foldedRanges(state(a)).size).toBe(1);
          expect(c.getScrollPosition(a)).toBe(167);
          expect(c.getMode(a)).toBe("source");
          expect(state(a).field(rawText)).toBe(body + "草稿");
          expect(undoDepth(state(a))).toBe(1);
        }
      expect([hits, indices]).toEqual(budget ? [6, 6] : [0, 0]);
      c.activateTab(a);
      expect(c.updateEditor(a, stale)).toBe(false);
      expect(c.runHistory("undo")).toBe(true);
      expect(state(a).field(rawText)).toBe(body);
      expect(c.isDirty(a)).toBe(false);
    } finally {
      c.dispose();
    }
  }
});

test("delayed index trims only the over-budget background parse without another switch", async () => {
  const s = createRawEditorState(body);
  const exact = cost(s) + cost(s.update({ effects: index(s) }).state);
  for (const budget of [exact, exact - 1]) {
    const { a, b, c, state } = setup(budget);
    try {
      await c.select();
      await c.select();
      const old = state(a);
      const active = state(b);
      const indexed = active.update({ effects: index(active) });
      expect(parserCostChanged(active, indexed.state)).toBe(true);
      expect(c.updateEditor(b, indexed)).toBe(true);
      expect(state(a)).toBe(old);
      expect(cost(state(a)) + cost(state(b))).toBe(exact);
      const selected = state(b).update({ selection: { anchor: 1 } });
      expect(parserCostChanged(indexed.state, selected.state)).toBe(false);
      expect(c.updateEditor(b, selected)).toBe(true);
      await Bun.sleep(300);
      expect(state(b)).toBe(selected.state);
      expect(!!state(a).facet(language)).toBe(budget === exact);
      expect(state(a).doc).toBe(old.doc);
      expect(c.getEditor(a)!.revision).toBe(0);
    } finally {
      c.dispose();
    }
  }
});

test("delayed trimming waits through suspended trash protection and preserves its receipt", async () => {
  const { a, b, c, state } = setup(cost(createRawEditorState(body)) * 2);
  try {
    await c.select();
    await c.select();
    c.updateEditor(b, state(b).update({ effects: index(state(b)) }));
    const old = state(a);
    const token = (await c.beginTrashProtection())!;
    expect(token).toBeTruthy();
    c.suspendTrashProtection(token);
    await Bun.sleep(300);
    expect(state(a)).toBe(old);
    const visible = c.registerVisibleImageView(b)!;
    expect(state(a)).toBe(old);
    visible.release();
    expect(state(a)).toBe(old);
    expect(c.resumeTrashProtection(token)).toBe(true);
    c.releaseTrashProtection(token);
    await Bun.sleep(300);
    expect(state(a).facet(language)).toBeNull();
    expect(state(b).field(headingStructureState)).not.toBeNull();
  } finally {
    c.dispose();
  }
});

test("idle trim uses current visible owners and leaves undo intact after a burst", async () => {
  const { a, b, d, c, state } = setup(cost(createRawEditorState(body)) * 3);
  try {
    await c.select();
    await c.select();
    const visible = c.registerVisibleImageView(b)!;
    await c.select();
    const old = state(a);
    const protectedTree = syntaxTree(state(b));
    for (let i = 0; i < 3; i++) {
      const edit = state(d).update({
        changes: { from: state(d).doc.length, insert: "\n\n# 标题" },
        userEvent: "input.type",
      });
      expect(c.updateEditor(d, edit)).toBe(true);
      expect(state(a)).toBe(old);
    }
    await Bun.sleep(300);
    expect(state(a).facet(language)).toBeNull();
    expect(syntaxTree(state(b))).toBe(protectedTree);
    expect(c.getEditor(d)!.revision).toBe(3);
    expect(c.runHistory("undo")).toBe(true);
    expect(state(d).field(rawText)).toBe(body);
    visible.release();
  } finally {
    c.dispose();
  }
});

test("a switch takes over a pending check and protects the new active parser", async () => {
  const { a, b, c, state } = setup(cost(createRawEditorState(body)) * 2);
  try {
    await c.select();
    await c.select();
    c.updateEditor(b, state(b).update({ effects: index(state(b)) }));
    const tree = syntaxTree(state(a));
    c.activateTab(a);
    expect(state(b).facet(language)).toBeNull();
    await Bun.sleep(300);
    expect(syntaxTree(state(a))).toBe(tree);
    expect(state(b).facet(language)).toBeNull();
  } finally {
    c.dispose();
  }
});

test("decision history distinguishes protected partial trees from skipped or excluded candidates", () => {
  const decisions = createParserDecisions();
  const partial = createRawEditorState("# title\n\nbody\n\n".repeat(600));
  const full = createRawEditorState(body);
  const excluded = createRawEditorState("x".repeat(17000));
  const tree = syntaxTree(partial);
  expect(tree.length).toBeLessThan(partial.doc.length);
  function run(
    active: EditorState,
    candidate: EditorState,
    bytes: number,
    trace: boolean
  ) {
    const paused: string[] = [];
    const retained = trimLabParsers(
      new Map([
        ["protected", { state: active }],
        ["secret.md", { state: candidate }],
      ]),
      ["protected", "secret.md"],
      (id) => id === "protected",
      bytes,
      (id) => paused.push(id),
      undefined,
      trace ? decisions.begin("active") : undefined
    );
    return { retained, paused };
  }
  function check(active: EditorState, candidate: EditorState, bytes = limit) {
    const result = run(active, candidate, bytes, true);
    expect(result).toEqual(run(active, candidate, bytes, false));
    const rows = decisions.read();
    const row = rows[rows.length - 1];
    expect(row).not.toContain("secret.md");
    expect(row).not.toContain("title");
    return row;
  }
  expect(check(partial, full)).toContain(
    `保护 ${tree.length}/${partial.doc.length} 未就绪1 排除0 后台核算 0/1 未核算`
  );
  expect(syntaxTree(partial)).toBe(tree);
  expect(check(full, partial)).toContain("未就绪1 排除0 超额0 保留0");
  expect(check(full, excluded)).toContain("未就绪0 排除1 超额0 保留0");
  expect(check(full, full, cost(full))).toContain("后台核算 0/1 未核算");
  expect(check(full, full, cost(full) * 2 - 1)).toContain("超额1 保留0");
  expect(check(full, full, cost(full) * 2)).toContain(
    `${cost(full)}B 超额0 保留1`
  );
});

test("ordinary activation traces are bounded, detached from samples and disabled without retention", async () => {
  for (const budget of [limit, 0]) {
    const decisions = createParserDecisions();
    const { a, b, c } = setup(budget, body, false, decisions);
    try {
      await c.select();
      await c.select();
      for (let i = 0; i < 15; i++) c.activateTab(i % 2 ? b : a);
      const rows = decisions.read();
      expect(rows).toHaveLength(budget ? 12 : 0);
      for (const row of rows) {
        expect(row).toStartWith("激活 保护");
        expect(row).toContain("后台核算 1/1");
        expect(row).toEndWith("保留1");
      }
      rows.length = 0;
      expect(decisions.read()).toHaveLength(budget ? 12 : 0);
    } finally {
      c.dispose();
    }
  }
});

function fixture(name: string, count = 300) {
  return Array.from(
    { length: count },
    (_, i) => `# ${name} ${i + 1}\n\n本地示例 **段落** ${i + 1}\n`
  ).join("\n");
}
const green = fixture("green");
const blue = fixture("blue");
function publishComplete({ c, state }: ReturnType<typeof setup>, id: string) {
  const s = state(id);
  expect(ensureSyntaxTree(s, s.doc.length, 1000)).not.toBeNull();
  expect(c.updateEditor(id, s.update({}))).toBe(true);
  expect(syntaxTree(state(id)).length).toBe(s.doc.length);
  expect(
    c.updateEditor(id, state(id).update({ effects: index(state(id)) }))
  ).toBe(true);
  expect(state(id).field(headingStructureState)).not.toBeNull();
}

test("single-view grace reuses the actual indexed 300-heading pair only after a bounded recheck", async () => {
  for (const count of [300, 48])
    for (const enabled of [false, true]) {
      const decisions = createParserDecisions();
      const t = setup(
        limit,
        fixture("green", count),
        false,
        decisions,
        enabled,
        fixture("blue", count)
      );
      const { a, b, c, state } = t;
      try {
        await c.select();
        publishComplete(t, a);
        const tree = syntaxTree(state(a)),
          structure = state(a).field(headingStructureState);
        await c.select();
        const keep = enabled || count === 48;
        expect(!!state(a).facet(language)).toBe(keep);
        expect(decisions.read().some((row) => row.includes("暂留1"))).toBe(
          enabled && count === 300
        );
        if (enabled && count === 300) {
          await Bun.sleep(280);
          expect(state(a).facet(language)).not.toBeNull();
        }
        publishComplete(t, b);
        await Promise.resolve();
        const published = decisions
          .read()
          .filter((row) => row.startsWith("解析就绪"));
        expect(published.length).toBe(enabled && count === 300 ? 1 : 0);
        if (published.length)
          expect(published[0]).toContain(
            `8483/8483 ${cost(state(b))}B 后台核算 1/1 8783/8783 ${cost(state(a))}B 超额0 保留1`
          );
        c.activateTab(a);
        expect(syntaxTree(state(a)) === tree).toBe(keep);
        expect(state(a).field(headingStructureState) === structure).toBe(keep);
        expect(!!state(b).facet(language)).toBe(keep);
      } finally {
        c.dispose();
      }
    }
});

test("incomplete target times out despite subsequent edits and preserves the departing draft", async () => {
  const t = setup(limit, body, false, undefined, true, blue);
  const { a, b, c, state } = t;
  try {
    await c.select();
    expect(
      c.updateEditor(
        a,
        state(a).update({
          changes: { from: 0, insert: "草稿" },
          userEvent: "input.type",
        })
      )
    ).toBe(true);
    await c.select();
    expect(state(a).facet(language)).not.toBeNull();
    for (const insert of ["改", "修"]) {
      await Bun.sleep(250);
      expect(state(a).facet(language)).not.toBeNull();
      expect(
        c.updateEditor(b, state(b).update({ changes: { from: 0, insert } }))
      ).toBe(true);
      expect(syntaxTree(state(b)).length).toBeLessThan(state(b).doc.length);
    }
    await Bun.sleep(420);
    expect(state(a).facet(language)).toBeNull();
    expect(state(a).field(rawText)).toBe("草稿" + body);
    c.activateTab(a);
    expect(c.runHistory("undo")).toBe(true);
    expect(state(a).field(rawText)).toBe(body);
    expect(state(b).field(rawText)).toBe("修改" + blue);
  } finally {
    c.dispose();
  }
});

test("temporary admission caps one departing parser at half budget and rechecks the full cost", async () => {
  const half = cost(createRawEditorState(body));
  for (const bytes of [2 * half, 2 * half - 1]) {
    const t = setup(bytes, body, false, undefined, true, blue);
    const { a, b, c, state } = t;
    try {
      await c.select();
      await c.select();
      expect(!!state(a).facet(language)).toBe(bytes === 2 * half);
      publishComplete(t, b);
      await Promise.resolve();
      expect(state(a).facet(language)).toBeNull();
      expect(state(b).field(headingStructureState)).not.toBeNull();
    } finally {
      c.dispose();
    }
  }
});

test("multi grace shares one half-budget across complete parses and skips oversized candidates", () => {
  const small = createRawEditorState(body);
  const large = createRawEditorState(fixture("large", 36));
  const active = createRawEditorState(blue);
  expect(syntaxTree(active).length).toBeLessThan(blue.length);
  const editors = new Map([
    ["a", { state: small }],
    ["b", { state: large }],
    ["d", { state: active }],
  ]);
  const both = cost(small) + cost(large);
  for (const [budget, drop] of [
    [2 * both, []],
    [2 * both - 1, ["a"]],
    [2 * cost(small), ["b"]],
    [2 * cost(small) - 1, ["a", "b"]],
  ] as const) {
    const paused: string[] = [];
    let timers = 0;
    trimLabParsers(
      editors,
      ["d", "b", "a"],
      (id) => id === "d",
      budget,
      (id) => paused.push(id),
      undefined,
      undefined,
      { departing: "b", multiple: true, schedule: () => timers++ }
    );
    expect(paused.sort()).toEqual([...drop]);
    expect(timers).toBe(drop.length === 2 ? 0 : 1);
  }
  const paused: string[] = [];
  trimLabParsers(
    editors,
    ["d", "b", "a"],
    (id) => id === "d" || id === "a",
    limit,
    (id) => paused.push(id),
    undefined,
    undefined,
    {
      departing: "b",
      multiple: true,
      schedule: () => {
        throw Error("unexpected grace with two visible views");
      },
    }
  );
  expect(paused).toEqual(["b"]);
});

test("multi grace retains both indexed backgrounds through publication without changing the draft", async () => {
  const decisions = createParserDecisions();
  const t = setup(limit, body, false, decisions, "multi", body, green);
  const { a, b, d, c, state } = t;
  try {
    await c.select();
    expect(
      c.updateEditor(
        a,
        state(a).update({
          changes: { from: 0, insert: "草稿" },
          userEvent: "input.type",
        })
      )
    ).toBe(true);
    publishComplete(t, a);
    const first = state(a);
    await c.select();
    publishComplete(t, b);
    const second = state(b);
    await c.select();
    expect(decisions.read().pop()).toEndWith("暂留2");
    publishComplete(t, d);
    await Promise.resolve();
    expect(decisions.read().pop()).toStartWith("解析就绪");
    for (const [id, original] of [
      [a, first],
      [b, second],
    ] as const) {
      expect(syntaxTree(state(id))).toBe(syntaxTree(original));
      expect(state(id).field(headingStructureState)).toBe(
        original.field(headingStructureState)
      );
    }
    c.activateTab(a);
    expect(state(a).field(rawText)).toBe("草稿" + body);
    expect(c.runHistory("undo")).toBe(true);
    expect(state(a).field(rawText)).toBe(body);
  } finally {
    c.dispose();
  }
});

test("multi grace expires as a group after input protection, preserving undo", async () => {
  const { a, b, c, state } = setup(
    limit,
    body,
    false,
    undefined,
    "multi",
    body,
    green
  );
  try {
    await c.select();
    expect(
      c.updateEditor(
        a,
        state(a).update({
          changes: { from: 0, insert: "草稿" },
          userEvent: "input.type",
        })
      )
    ).toBe(true);
    await c.select();
    await c.select();
    c.setEditorInputBlocked(true);
    await Bun.sleep(900);
    for (const id of [a, b]) expect(state(id).facet(language)).not.toBeNull();
    c.setEditorInputBlocked(false);
    for (const id of [a, b]) expect(state(id).facet(language)).toBeNull();
    c.activateTab(a);
    expect(state(a).field(rawText)).toBe("草稿" + body);
    expect(c.runHistory("undo")).toBe(true);
    expect(state(a).field(rawText)).toBe(body);
  } finally {
    c.dispose();
  }
});

test("multi grace rechecks the latest image cost on publication and retains only the most recent fit", async () => {
  const { images, options } = createMainParserLab("grace-multi")!;
  const full = createRawEditorState(green);
  expect(ensureSyntaxTree(full, full.doc.length, 1000)).not.toBeNull();
  const ready = full.update({}).state;
  const room =
    cost(ready.update({ effects: index(ready) }).state) +
    cost(createRawEditorState(body));
  const pool = createEditingImagePool("image", imageLeaving(room));
  const view = images.mount(pool.diagnostics);
  pool.onGrowth(view.notifyGrowth!);
  const t = setup(
    limit,
    body,
    false,
    undefined,
    options.parserGraceLab,
    body,
    green,
    options.imageBudgetLab
  );
  const { a, b, c, d, state } = t;
  try {
    await c.select();
    await c.select();
    await c.select();
    const lease = pool.acquire("a.png", () => undefined)!;
    await Bun.sleep(0);
    expect(lease.getSnapshot().status).toBe("ready");
    expect(images.remainingLiveBytes()).toBe(room);
    for (const id of [a, b]) expect(state(id).facet(language)).not.toBeNull();
    publishComplete(t, d);
    await Promise.resolve();
    expect(state(a).facet(language)).toBeNull();
    expect(state(b).facet(language)).not.toBeNull();
    expect(cost(state(d)) + cost(state(b))).toBe(room);
    lease.release();
    expect(state(a).facet(language)).toBeNull();
  } finally {
    view.release();
    pool.dispose();
    c.dispose();
  }
});

test("only the departing tab can wait, and a new activation cancels the previous expiry", async () => {
  const decisions = createParserDecisions();
  const t = setup(limit, body, false, decisions, true, body, green);
  const { a, b, c, d, state } = t;
  try {
    await c.select();
    await c.select();
    await c.select();
    expect(state(a).facet(language)).toBeNull();
    expect(state(b).facet(language)).not.toBeNull();
    expect(state(d).facet(language)).not.toBeNull();
    c.activateTab(b);
    expect(state(d).facet(language)).toBeNull();
    const before = decisions.read();
    await Bun.sleep(900);
    expect(decisions.read()).toEqual(before);
    expect(state(b).facet(language)).not.toBeNull();
  } finally {
    c.dispose();
  }
});

test("protected operation delays expiry without renewing grace, disposal cancels pending work", async () => {
  for (const dispose of [true, false]) {
    const decisions = createParserDecisions();
    const { a, c, state } = setup(limit, body, false, decisions, true, blue);
    await c.select();
    await c.select();
    const saved = state(a);
    expect(saved.facet(language)).not.toBeNull();
    const before = decisions.read();
    if (dispose) c.dispose();
    else c.setEditorInputBlocked(true);
    try {
      await Bun.sleep(900);
      expect(decisions.read()).toEqual(before);
      if (!dispose) {
        expect(state(a)).toBe(saved);
        c.setEditorInputBlocked(false);
        expect(state(a).facet(language)).toBeNull();
      }
    } finally {
      if (!dispose) c.dispose();
    }
  }
});

test("queued publication rechecks respect protection, new activations and disposal", async () => {
  for (const action of ["block", "switch", "dispose"]) {
    const decisions = createParserDecisions();
    const t = setup(limit, body, false, decisions, true, blue, green);
    const { a, b, c, d, state } = t;
    try {
      await c.select();
      await c.select();
      const before = decisions.read();
      publishComplete(t, b);
      expect(decisions.read()).toEqual(before);
      if (action === "block") c.setEditorInputBlocked(true);
      else if (action === "dispose") c.dispose();
      else c.activateTab(a);
      const after = decisions.read();
      await Promise.resolve();
      expect(decisions.read()).toEqual(after);
      if (action === "block") {
        expect(after).toEqual(before);
        c.setEditorInputBlocked(false);
        expect(decisions.read().length).toBe(before.length + 1);
        expect(state(a).facet(language)).not.toBeNull();
      } else if (action === "switch") {
        await c.select();
        expect(syntaxTree(state(d)).length).toBeLessThan(green.length);
        expect(state(a).facet(language)).not.toBeNull();
      }
    } finally {
      if (action !== "dispose") c.dispose();
    }
  }
});

test("background updates and partial tree publication cannot end an active grace period", async () => {
  const decisions = createParserDecisions();
  const t = setup(limit, body, false, decisions, true, blue);
  const { a, b, c, state } = t;
  try {
    await c.select();
    await c.select();
    const before = decisions.read();
    publishComplete(t, a);
    const s = state(b);
    expect(ensureSyntaxTree(s, 4500, 1000)).not.toBeNull();
    expect(c.updateEditor(b, s.update({}))).toBe(true);
    expect(syntaxTree(state(b)).length).toBeLessThan(s.doc.length);
    await Promise.resolve();
    expect(decisions.read()).toEqual(before);
    publishComplete(t, b);
    await Promise.resolve();
    const rows = decisions.read();
    expect(rows[rows.length - 1]).toStartWith("解析就绪");
  } finally {
    c.dispose();
  }
});

test("an intervening parser restart keeps the original pending check alive", async () => {
  const decisions = createParserDecisions();
  const t = setup(limit, body, false, decisions, true, blue);
  const { a, b, c, state } = t;
  try {
    await c.select();
    await c.select();
    const before = decisions.read();
    publishComplete(t, b);
    expect(
      c.updateEditor(
        b,
        state(b).update({ effects: restartParserForFaultTest() })
      )
    ).toBe(true);
    expect(syntaxTree(state(b)).length).toBeLessThan(blue.length);
    await Promise.resolve();
    expect(decisions.read()).toEqual(before);
    expect(state(a).facet(language)).not.toBeNull();
    await Bun.sleep(900);
    expect(state(a).facet(language)).toBeNull();
    expect(decisions.read().length).toBe(before.length + 1);
  } finally {
    c.dispose();
  }
});

test("releasing protection checks the latest tree without expiring a newer partial parse", async () => {
  const decisions = createParserDecisions();
  const t = setup(limit, body, false, decisions, true, blue);
  const { a, b, c, state } = t;
  try {
    await c.select();
    await c.select();
    const before = decisions.read();
    publishComplete(t, b);
    const token = await c.beginTrashProtection();
    expect(token).not.toBeNull();
    c.suspendTrashProtection(token!);
    expect(
      c.updateEditor(
        b,
        state(b).update({ effects: restartParserForFaultTest() })
      )
    ).toBe(true);
    c.releaseTrashProtection(token!);
    expect(syntaxTree(state(b)).length).toBeLessThan(blue.length);
    expect(decisions.read()).toEqual(before);
    expect(state(a).facet(language)).not.toBeNull();
    publishComplete(t, b);
    await Promise.resolve();
    expect(decisions.read().length).toBe(before.length + 1);
    expect(state(a).facet(language)).not.toBeNull();
  } finally {
    c.dispose();
  }
});

test("single-view grace never admits faulted or oversized candidates, excluded targets or split views", async () => {
  for (const mode of [true, "multi"] as const)
    for (const branch of [
      "fault",
      "large",
      "split",
      "incomplete",
      "background",
    ]) {
      const { a, c, state } = setup(
        limit,
        branch === "incomplete" ? green : body,
        branch === "split",
        undefined,
        mode,
        branch === "large"
          ? "段落\n\n".repeat(4200)
          : branch === "background"
            ? "x".repeat(10000)
            : blue
      );
      try {
        await c.select();
        if (branch === "fault")
          state(a).field(editorFaultSession).fault = "parser";
        await c.select();
        expect(state(a).facet(language)).toBeNull();
      } finally {
        c.dispose();
      }
    }
});

test("tree plus index fits exactly, one byte less pauses until needed", async () => {
  const s = createRawEditorState(body);
  const exact = cost(s) + cost(s.update({ effects: index(s) }).state);
  expect(exact).toBeGreaterThan(cost(s) * 2);
  for (const budget of [exact, exact - 1]) {
    const { a, b, c, state } = setup(budget);
    try {
      await c.select();
      c.updateEditor(a, state(a).update({ effects: index(state(a)) }));
      const old = state(a).field(headingStructureState);
      await c.select();
      expect(state(a).field(headingStructureState)).toBe(
        budget === exact ? old : null
      );
      expect(!!state(a).facet(language)).toBe(budget === exact);
      await c.closeTab(b);
      expect(c.getSnapshot().snapshot?.documentId).toBe(a);
      expect(syntaxTree(state(a)).length).toBe(body.length);
      expect(c.getEditor(b)).toBeUndefined();
    } finally {
      c.dispose();
    }
  }
});

// Four Base64 characters cost eight bytes. One decoded pixel and one
// display together cost eight more. Only image metadata is simulated.
const imageLeaving = (bytes: number) => (request: { requestId: string }) =>
  Promise.resolve({
    protocolVersion: 1,
    requestId: request.requestId,
    ok: true,
    mime: "image/png",
    data: "AAAA",
    width: (MAX_IMAGE_CACHE_BYTES - bytes - 8) / 8,
    height: 1,
    identity: "b".repeat(64),
  });

function splitBudget() {
  const pool = createSharedEditingImageBudget();
  const controller = setup(
    limit,
    body,
    true,
    undefined,
    false,
    body,
    body,
    pool
  );
  const leaving = (bytes: number) => pool.attach("image", imageLeaving(bytes));
  return { ...controller, pool, leaving };
}

test("image growth during grace waits for publication and uses the latest costs", async () => {
  for (const scenario of ["fits", "full", "released while blocked"]) {
    const { images, options } = createMainParserLab("grace")!;
    const t = setup(
      limit,
      body,
      false,
      undefined,
      true,
      blue,
      body,
      options.imageBudgetLab
    );
    const { a, b, c, state } = t;
    const pool = createEditingImagePool(
      "image",
      imageLeaving(scenario === "fits" ? 900_000 : 0)
    );
    const view = images.mount(pool.diagnostics);
    pool.onGrowth(view.notifyGrowth!);
    try {
      await c.select();
      const saved = state(a);
      await c.select();
      expect(syntaxTree(state(b)).length).toBeLessThan(blue.length);
      if (scenario === "released while blocked") c.setEditorInputBlocked(true);
      const lease = pool.acquire("a.png", () => undefined)!;
      await Bun.sleep(0);
      expect(lease.getSnapshot().status).toBe("ready");
      if (scenario === "released while blocked") {
        lease.release();
        c.setEditorInputBlocked(false);
      }
      expect(state(a).facet(language)).not.toBeNull();
      publishComplete(t, b);
      await Promise.resolve();
      expect(cost(saved) + cost(state(b))).toBeLessThan(900_000);
      expect(!!state(a).facet(language)).toBe(scenario !== "full");
    } finally {
      view.release();
      pool.dispose();
      c.dispose();
    }
  }
});

test("private image pools trim ordinary tabs after reload and preserve undo", async () => {
  for (const mode of ["retain", "grace"]) {
    const { images, options } = createMainParserLab(mode)!;
    const { a, b, d, c, state } = setup(
      options.parserRetentionLabBytes,
      body,
      false,
      options.parserDecisions,
      options.parserGraceLab,
      body,
      body,
      options.imageBudgetLab
    );
    const bytes = cost(createRawEditorState(body));
    let pool = createEditingImagePool("before", imageLeaving(bytes * 2));
    const view = images.mount(() =>
      c.getSnapshot().snapshot?.documentId === d
        ? pool.diagnostics()
        : undefined
    );
    pool.onGrowth(view.notifyGrowth!);
    try {
      await c.select();
      await c.select();
      expect(
        c.updateEditor(
          b,
          state(b).update({
            changes: { from: 2, to: 3, insert: "草" },
            userEvent: "input.type",
          })
        )
      ).toBe(true);
      await c.select();
      const active = state(d);
      const draft = state(b);
      expect(cost(active) + cost(draft)).toBe(bytes * 2);
      const revision = c.getEditor(b)!.revision;
      expect(state(a).facet(language)).not.toBeNull();
      pool.acquire("a.png", () => undefined);
      await Bun.sleep(0);
      expect(images.remainingLiveBytes()).toBe(bytes * 2);
      expect(state(a).facet(language)).toBeNull();
      expect(state(b)).toBe(draft);
      pool.dispose();
      pool = createEditingImagePool("after", imageLeaving(0));
      pool.onGrowth(view.notifyGrowth!);
      c.setEditorInputBlocked(true);
      const lease = pool.acquire("a.png", () => undefined)!;
      await Bun.sleep(0);
      expect(images.remainingLiveBytes()).toBe(0);
      expect(state(b)).toBe(draft);
      c.setEditorInputBlocked(false);
      expect(state(b).facet(language)).toBeNull();
      expect(state(b).doc).toBe(draft.doc);
      expect(state(b).selection).toBe(draft.selection);
      expect(c.getEditor(b)!.revision).toBe(revision);
      expect(state(d)).toBe(active);
      lease.release();
      await Bun.sleep(0);
      expect(state(b).facet(language)).toBeNull();
      c.activateTab(b);
      expect(c.runHistory("undo")).toBe(true);
      expect(state(b).field(rawText)).toBe(body);
    } finally {
      view.release();
      pool.dispose();
      c.dispose();
    }
  }
});

test("image growth charges active and recent parses first, without a tab switch", async () => {
  const { a, b, d, c, state, pool, leaving } = splitBudget();
  const bytes = cost(createRawEditorState(body));
  const scope = leaving(bytes * 2);
  try {
    await c.select();
    await c.select();
    await c.select();
    const active = state(d);
    const recent = state(b);
    const lease = scope.acquire("a.png", () => undefined)!;
    expect(pool.remainingLiveBytes()).toBe(MAX_IMAGE_CACHE_BYTES);
    expect(state(a).facet(language)).not.toBeNull();
    await Bun.sleep(0);
    expect(lease.getSnapshot().status).toBe("ready");
    expect(pool.remainingLiveBytes()).toBe(bytes * 2);
    expect(state(a).facet(language)).toBeNull();
    expect(state(b)).toBe(recent);
    expect(state(d)).toBe(active);
    lease.release();
    expect(pool.remainingLiveBytes()).toBe(MAX_IMAGE_CACHE_BYTES);
    await Bun.sleep(0);
    expect(state(a).facet(language)).toBeNull();
    c.activateTab(a);
    expect(state(a).facet(language)).not.toBeNull();
  } finally {
    scope.dispose();
    c.dispose();
  }
});

test("full image pool protects visible editors, waits for input and preserves undo", async () => {
  const { a, b, d, c, state, pool, leaving } = splitBudget();
  const scope = leaving(0);
  try {
    await c.select();
    const change = state(a).update({
      changes: { from: 0, insert: "草稿" },
      userEvent: "input.type",
    });
    expect(c.updateEditor(a, change)).toBe(true);
    await c.select();
    const view = c.registerVisibleImageView(b)!;
    await c.select();
    const old = state(a);
    const visible = state(b);
    const active = state(d);
    c.setEditorInputBlocked(true);
    scope.acquire("a.png", () => undefined);
    await Bun.sleep(0);
    expect(pool.remainingLiveBytes()).toBe(0);
    expect(state(a)).toBe(old);
    expect(old.facet(language)).not.toBeNull();
    c.setEditorInputBlocked(false);
    expect(state(a).facet(language)).toBeNull();
    expect(state(a).doc).toBe(old.doc);
    expect(state(a).selection).toBe(old.selection);
    expect(c.getEditor(a)!.revision).toBe(1);
    expect(state(b)).toBe(visible);
    expect(state(d)).toBe(active);
    view.release();
    expect(state(b).facet(language)).toBeNull();
    c.activateTab(a);
    expect(state(d).facet(language)).toBeNull();
    expect(c.runHistory("undo")).toBe(true);
    expect(state(a).field(rawText)).toBe(body);
  } finally {
    scope.dispose();
    c.dispose();
  }
});

test("recent background wins under pressure, paused state waits for activation", async () => {
  const { a, b, d, c, state } = setup(cost(createRawEditorState(body)) * 2);
  try {
    await c.select();
    await c.select();
    c.activateTab(a);
    const original = syntaxTree(state(a));
    await c.select();
    expect(syntaxTree(state(a))).toBe(original);
    expect(state(b).facet(language)).toBeNull();
    c.activateTab(a);
    await c.closeTab(d);
    expect(c.getSnapshot().snapshot?.documentId).toBe(a);
    expect(state(b).facet(language)).toBeNull();
    c.activateTab(b);
    expect(syntaxTree(state(b)).length).toBe(body.length);
    expect(syntaxTree(state(a))).toBe(original);
    await c.clear();
    expect(c.measureMarkdownTrees().accountedBytes).toBe(0);
  } finally {
    c.dispose();
  }
});

test("visible registration protects over-budget views and stale release cannot evict", async () => {
  const { a, b, c, state } = setup(1);
  try {
    await c.select();
    await c.select();
    expect(state(a).facet(language)).toBeNull();
    const stale = c.registerVisibleImageView(a)!;
    const live = c.registerVisibleImageView(a)!;
    const tree = syntaxTree(state(a));
    stale.release();
    c.activateTab(a);
    c.activateTab(b);
    expect(syntaxTree(state(a))).toBe(tree);
    expect(
      c.measureMarkdownTrees().byRole.visible.accountedBytes
    ).toBeGreaterThan(0);
    live.release();
    expect(state(a).facet(language)).toBeNull();
    expect(state(b).facet(language)).not.toBeNull();
  } finally {
    c.dispose();
  }
});

test("single-view retention keeps ordinary write ownership across tab changes", async () => {
  for (const [bytes, guard] of [
    [undefined, false],
    [limit, false],
    [limit, true],
  ] as const) {
    const { a, b, c, state } = setup(bytes, body, guard);
    try {
      await c.select();
      const first = prepareEditorViewState(c, a)!;
      const ready = index(first);
      const oldEdit = first.update({ changes: { from: 0, insert: "旧" } });
      const oldIndex = first.update({ effects: ready });
      await c.select();
      const second = prepareEditorViewState(c, b)!;
      expect(c.updateEditor(a, oldEdit)).toBe(false);
      expect(c.updateEditor(a, oldIndex)).toBe(false);
      expect(c.updateEditor(b, oldIndex)).toBe(false);
      if (!guard) expect(c.registerVisibleImageView(a)).toBeUndefined();
      const inactive = state(a);
      expect(inactive).not.toBe(first);
      expect(syntaxTree(inactive) === syntaxTree(first)).toBe(!!bytes);
      // Simulate a deferred index delivered against the current state. Identical
      // file contents alone must not authorize an index from the other tab.
      const foreign = inactive.update({ effects: index(second) });
      expect(c.updateEditor(a, foreign)).toBe(true);
      expect(state(a).field(headingStructureState)).toBeNull();
      expect(c.updateEditor(a, state(a).update({ effects: ready }))).toBe(true);
      expect(state(a).field(headingStructureState)).toBe(
        bytes ? ready.value : null
      );
      const before = state(a);
      c.activateTab(a);
      const mounted = prepareEditorViewState(c, a)!;
      expect(syntaxTree(mounted) === syntaxTree(first)).toBe(!!bytes);
      expect(mounted.field(headingStructureState)).toBe(
        bytes ? ready.value : null
      );
      expect(
        c.updateEditor(a, before.update({ selection: { anchor: 2 } }))
      ).toBe(false);
      c.activateTab(b);
      const active = state(b);
      const draft = state(a).update({
        changes: { from: 0, insert: "草稿" },
        userEvent: "input.type",
      });
      expect(c.updateEditor(a, draft)).toBe(!guard);
      expect(c.getEditor(a)!.revision).toBe(guard ? 0 : 1);
      expect(c.isDirty(a)).toBe(!guard);
      expect(state(a).field(rawText)).toBe(guard ? body : "草稿" + body);
      if (!guard) {
        expect(c.updateEditor(a, state(a).update({ effects: ready }))).toBe(
          true
        );
        expect(state(a).field(headingStructureState)).toBeNull();
      }
      expect(c.getSnapshot().snapshot?.documentId).toBe(b);
      expect(state(b)).toBe(active);
      expect(c.getEditor(b)!.revision).toBe(0);
      c.activateTab(a);
      expect(c.runHistory("undo")).toBe(!guard);
      expect(state(a).field(rawText)).toBe(body);
      expect(c.isDirty(a)).toBe(false);
      await c.reload();
      expect(state(a).field(editorFaultSession)).not.toBe(
        first.field(editorFaultSession)
      );
      expect(c.updateEditor(a, oldIndex)).toBe(false);
      expect(c.updateEditor(a, state(a).update({ effects: ready }))).toBe(true);
      expect(state(a).field(headingStructureState)).toBeNull();
    } finally {
      c.dispose();
    }
  }
});

test("single-view idle trim releases a grown background draft without changing the active editor", async () => {
  const { a, b, c, state } = setup(limit, body, false);
  try {
    await c.select();
    await c.select();
    const active = state(b);
    expect(state(a).facet(language)).not.toBeNull();
    const draft = state(a).update({
      changes: { from: 0, insert: "段落\n\n".repeat(4200) },
      userEvent: "input.type",
    });
    expect(c.updateEditor(a, draft)).toBe(true);
    await Bun.sleep(300);
    expect(state(a).facet(language)).toBeNull();
    expect(state(a).doc).toBe(draft.state.doc);
    expect(c.getEditor(a)!.revision).toBe(1);
    expect(state(b)).toBe(active);
    c.activateTab(a);
    expect(c.runHistory("undo")).toBe(true);
    expect(state(a).field(rawText)).toBe(body);
  } finally {
    c.dispose();
  }
});

test("a delayed worker reply cannot replace a new parse after a single-view round trip", async () => {
  // Run the actual worker, but hold the delivery callback across view teardown.
  const deliveries: Promise<() => void>[] = [];
  const workers = new Set<Worker>();
  const previous = setMarkdownWorkerFactory(() => {
    const worker = new Worker(
      new URL("./markdown-parser.worker.ts", import.meta.url).href
    );
    workers.add(worker);
    const bridge: MarkdownWorker = {
      onmessage: null,
      onerror: null,
      onmessageerror: null,
      terminate: () => {
        workers.delete(worker);
        worker.terminate();
      },
      postMessage(request) {
        const deliver = bridge.onmessage!;
        deliveries.push(
          new Promise((resolve, reject) => {
            worker.onmessage = (event: MessageEvent<MarkdownParseResponse>) =>
              resolve(() => deliver(event));
            worker.onerror = reject;
            worker.postMessage(request);
          })
        );
      },
    };
    return bridge;
  });
  const { a, b, c, state } = setup(limit, body, false);
  try {
    await c.select();
    const start = state(a);
    const session = start.field(asyncMarkdownSession);
    session.mountView(start);
    await c.select();
    session.destroy();
    expect(state(a).field(asyncMarkdownSession)).toBe(session);
    c.activateTab(a);
    session.mountView(state(a));
    const change = state(a).update({
      changes: { from: state(a).doc.length, insert: "\n" + "x".repeat(12000) },
    });
    expect(c.updateEditor(a, change)).toBe(true);
    session.acceptViewChange(state(a));
    await Promise.resolve();
    const late = await deliveries[0];
    c.activateTab(b);
    session.destroy();
    expect(workers.size).toBe(0);
    expect(state(a).facet(language)).toBeNull();
    const other = state(b);
    late();
    expect(state(b)).toBe(other);
    expect(session.retainedTree).toBeUndefined();
    c.activateTab(a);
    const current = state(a).field(asyncMarkdownSession);
    expect(current).not.toBe(session);
    current.mountView(state(a));
    await Promise.resolve();
    const reply = await deliveries[1];
    late();
    expect(session.snapshot().completed).toBe(0);
    expect(current.retainedTree).toBeUndefined();
    reply();
    expect(current.snapshot().completed).toBe(1);
    expect(current.retainedTree).toBeDefined();
    expect(ensureSyntaxTree(state(a), state(a).doc.length, 1000)).toBe(
      current.retainedTree!
    );
    expect(state(a).field(editorFaultSession).fault).toBeNull();
    expect(c.getEditor(a)!.revision).toBe(1);
    expect(c.getEditor(b)!.revision).toBe(0);
  } finally {
    setMarkdownWorkerFactory(previous);
    c.getEditor(a)?.state.field(asyncMarkdownSession, false)?.destroy();
    for (const worker of workers) worker.terminate();
    c.dispose();
  }
});

test("non-lab, invalid budgets, long lines and larger documents retain no background parser", async () => {
  for (const [budget, text, guard] of [
    [undefined, body, false],
    [0, body, true],
    [limit + 1, body, true],
    [NaN, body, true],
    [limit, "x".repeat(10000), true],
    [limit, "段落\n\n".repeat(4100), true],
  ] as const) {
    const { a, c, state } = setup(budget, text, guard);
    try {
      await c.select();
      await c.select();
      expect(state(a).facet(language)).toBeNull();
    } finally {
      c.dispose();
    }
  }
});

test("a cached tree keeps no image decoration and cannot cross a reload", async () => {
  const raw = "before\n\n![one](a.png)";
  const { c, a, state } = setup(limit, raw);
  const pool = createEditingImagePool(crypto.randomUUID(), () =>
    Promise.resolve(null)
  );
  try {
    await c.select();
    const summary = summarizeImages(raw);
    c.updateEditor(
      a,
      state(a).update({
        effects: editingImagesEffect.of({
          reset: true,
          items: [
            {
              semantic: summary.images[0],
              source: summary.sources[0],
              pool,
              valid: () => true,
            },
          ],
        }),
      })
    );
    const tree = syntaxTree(state(a));
    const old = state(a).field(editorFaultSession);
    expect(state(a).field(editingImageField).base.size).toBe(1);
    await c.select();
    expect(state(a).field(editingImageField).base.size).toBe(0);
    c.activateTab(a);
    expect(syntaxTree(state(a))).toBe(tree);
    await c.reload();
    expect(state(a).field(editorFaultSession)).not.toBe(old);
    expect(syntaxTree(state(a))).not.toBe(tree);
  } finally {
    c.dispose();
    pool.dispose();
  }
});

test("safe source cannot reacquire a parser through a cache hit", async () => {
  const { a, c, state } = setup(limit);
  try {
    await c.select();
    const session = state(a).field(editorFaultSession);
    reportEditorFault(session, "presentation");
    expect(c.enterSafeSource(a, session)).toBe(true);
    await c.select();
    c.activateTab(a);
    expect(c.isSafeSource(a)).toBe(true);
    expect(state(a).facet(language)).toBeNull();
  } finally {
    c.dispose();
  }
});
