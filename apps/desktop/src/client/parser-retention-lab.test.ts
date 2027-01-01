import { expect, test } from "bun:test";

import { undoDepth } from "@codemirror/commands";
import { language, syntaxTree, foldedRanges } from "@codemirror/language";
import type { EditorState } from "@codemirror/state";

import { analyzeTextFidelity } from "../shared/text-fidelity";

import { createDocumentController } from "./documents";
import { createEditingImagePool } from "./editing-image-pool";
import { editingImageField, editingImagesEffect } from "./editing-images";
import { editorFaultSession, reportEditorFault } from "./editor-fault";
import { headingToggleTransaction } from "./heading-folding";
import {
  headingStructureState,
  headingStructureReady,
  headingStructureSteps,
} from "./heading-structure";
import { summarizeImages } from "./image-summary";
import { MARKDOWN_DERIVED_TOTAL_BUDGET as limit } from "./markdown-cache-cost";
import { measureMarkdownTrees } from "./markdown-tree-inventory";
import { parserCostChanged } from "./parser-retention-lab";
import { createRawEditorState, rawText } from "./raw-buffer";

const body = "# 标题\n\n中文 **粗体**\n\n# 末尾\n\n结束";
function setup(bytes?: number, first = body, guard = true) {
  const docs = [first, body, body].map((text, i) => ({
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
    { activeDocumentInputOnly: guard, parserRetentionLabBytes: bytes }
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

test("non-lab, invalid budgets, long lines and larger documents retain no background parser", async () => {
  for (const [budget, text, guard] of [
    [limit, body, false],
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
