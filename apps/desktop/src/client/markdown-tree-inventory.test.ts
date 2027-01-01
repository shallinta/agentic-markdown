import { expect, test } from "bun:test";

import { undoDepth } from "@codemirror/commands";
import {
  ensureSyntaxTree,
  syntaxTree,
  syntaxTreeAvailable,
} from "@codemirror/language";

import type { DocumentSnapshot } from "../shared/documents";
import { analyzeTextFidelity } from "../shared/text-fidelity";

import {
  asyncMarkdownSession,
  setMarkdownWorkerFactory,
} from "./async-markdown";
import { createDocumentController } from "./documents";
import { createDualActiveEditorLab } from "./dual-readonly-editor-lab";
import {
  headingStructureSteps,
  headingStructureReady,
} from "./heading-structure";
import { estimateMarkdownTreeCost } from "./markdown-cache-cost";
import { measureMarkdownTrees } from "./markdown-tree-inventory";
import { createRawEditorState, rawText } from "./raw-buffer";

const zero = {
  documents: 0,
  bufferBytes: 0,
  estimatedObjectBytes: 0,
  accountedBytes: 0,
};

test("shared roots go to active then visible regardless of insertion order", () => {
  const state = createRawEditorState("# 内容");
  const copy = createRawEditorState("# 内容");
  const cost = estimateMarkdownTreeCost(syntaxTree(state));
  expect(cost.accountedBytes).toBeGreaterThan(0);
  expect(syntaxTree(copy)).not.toBe(syntaxTree(state));
  const editors = new Map([
    ["hidden", { state }],
    ["copy", { state: copy }],
    ["other", { state }],
    ["focused", { state }],
  ]);
  const sample = () =>
    measureMarkdownTrees(editors, (id) =>
      id === "focused" ? "active" : id === "other" ? "visible" : "background"
    );
  const one = { documents: 1, ...cost };
  expect(sample()).toMatchObject({
    uniqueRoots: 2,
    accountedBytes: cost.accountedBytes * 2,
    byRole: {
      active: one,
      visible: { ...zero, documents: 1 },
      background: { ...one, documents: 2 },
    },
  });
  editors.delete("focused");
  expect(sample().byRole).toEqual({
    active: zero,
    visible: one,
    background: { ...one, documents: 2 },
  });
  editors.delete("other");
  expect(sample().byRole.background.accountedBytes).toBe(
    cost.accountedBytes * 2
  );
});

test("visible registration follows the current mount and active takes precedence when detached", async () => {
  const {
    controller: c,
    documents: [a, b],
    dispose,
  } = await createDualActiveEditorLab();
  try {
    const roles = () => c.measureMarkdownTrees().byRole;
    const old = c.registerVisibleImageView(a.documentId)!;
    const current = c.registerVisibleImageView(a.documentId)!;
    c.activateTab(b.documentId);
    old.release();
    expect(roles().visible.documents).toBe(1);
    expect(roles().visible.accountedBytes).toBeGreaterThan(0);
    c.activateTab(a.documentId);
    const active = roles().active;
    current.release();
    expect(roles()).toEqual({
      active,
      visible: zero,
      background: { ...zero, documents: 1 },
    });
    c.activateTab(b.documentId);
    expect(roles().background).toEqual({ ...zero, documents: 1 });
    const next = c.registerVisibleImageView(a.documentId)!;
    current.release();
    expect(roles().visible.documents).toBe(1);
    next.release();
    expect(roles().visible).toEqual(zero);
  } finally {
    dispose();
  }
});

function fixture(body: string, i: number): DocumentSnapshot {
  const text = "# 文档" + i + "\n\n" + body + "\n\n# 尾部\n\n末段\n";
  return {
    documentId: crypto.randomUUID(),
    handle: crypto.randomUUID(),
    fileName: "fixture-" + i + ".md",
    revision: 1,
    hash: "a".repeat(64),
    text,
    byteLength: new TextEncoder().encode(text).length,
    fidelity: analyzeTextFidelity(text),
    writeCapability: { writable: true, reason: "writable" },
  };
}

test("sampling two visible editors counts shared trees once without changing parser work", async () => {
  const docs = [
    ("**bold** [link](local.md) " + "abcdefghij ".repeat(21) + "\n\n").repeat(
      2000
    ),
    "**x** ".repeat(2000),
  ].map(fixture);
  let next = 0;
  const c = createDocumentController(
    {
      selectDocument: (req) =>
        Promise.resolve({ ...req, ok: true, snapshot: docs[next++] }),
      cancelDocument: () => Promise.resolve(null),
      releaseDocument: () => Promise.resolve(null),
      readDocument: () => Promise.reject(Error("unexpected read")),
    },
    undefined,
    undefined,
    undefined,
    { activeDocumentInputOnly: true }
  );
  const state = (id: string) => c.getEditor(id)!.state;
  const sample = c.measureMarkdownTrees;
  const empty = sample();
  expect(empty).toEqual({
    editorTrees: 0,
    sessionTrees: 0,
    indexTrees: 0,
    uniqueRoots: 0,
    bufferBytes: 0,
    estimatedObjectBytes: 0,
    accountedBytes: 0,
    indexBytesByRole: { active: 0, visible: 0, background: 0 },
    byRole: { active: zero, visible: zero, background: zero },
  });
  const releases = new Map<string, () => void>();
  const previous = setMarkdownWorkerFactory(
    () =>
      new Worker(new URL("./markdown-parser.worker.ts", import.meta.url).href)
  );
  try {
    const costs: number[] = [];
    for (const { documentId: id, text } of docs) {
      await c.select();
      const owner = c.registerVisibleImageView(id)!;
      const s = state(id),
        session = s.field(asyncMarkdownSession);
      session.mount(s);
      releases.set(id, () => {
        session.destroy();
        owner.release();
      });
      const before = session.snapshot();
      expect(before.started).toBe(1);
      const pending = sample();
      expect(pending.sessionTrees).toBe(costs.length);
      expect(pending.uniqueRoots).toBe(costs.length + 1);
      expect(session.snapshot()).toEqual(before);
      const ticket = session.request(s.doc);
      await ticket.promise;
      const tree = ticket.tree!;
      expect(tree).toBeDefined();
      expect(syntaxTree(s)).not.toBe(tree);
      const cost = estimateMarkdownTreeCost(tree).accountedBytes;
      // Until CM publishes the reply both the placeholder and result exist.
      expect(sample()).toMatchObject({
        uniqueRoots: costs.length + 2,
        sessionTrees: costs.length + 1,
        accountedBytes: pending.accountedBytes + cost,
      });
      expect(ensureSyntaxTree(s, Math.min(103000, s.doc.length), 1000)).toBe(
        tree
      );
      expect(c.updateEditor(id, s.update({}))).toBe(true);
      const task = headingStructureSteps(state(id));
      let step = task.next();
      while (!step.done) step = task.next();
      expect(step.value.sections.length).toBe(2);
      expect(
        c.updateEditor(
          id,
          state(id).update({ effects: headingStructureReady.of(step.value) })
        )
      ).toBe(true);
      expect(state(id).field(rawText)).toBe(text);
      costs.push(cost);
    }
    const [a, b] = docs.map((d) => d.documentId);
    const full = sample();
    expect(full).toMatchObject({
      editorTrees: 2,
      indexBytesByRole: { active: 256, visible: 256, background: 0 },
      indexTrees: 2,
      sessionTrees: 2,
      uniqueRoots: 2,
      accountedBytes: costs[0] + costs[1],
      byRole: {
        active: { documents: 1, accountedBytes: costs[1] },
        visible: { documents: 1, accountedBytes: costs[0] },
        background: zero,
      },
    });
    c.activateTab(a);
    expect(sample()).toEqual({
      ...full,
      byRole: {
        active: full.byRole.visible,
        visible: full.byRole.active,
        background: zero,
      },
    });
    c.activateTab(b);
    expect(sample()).toEqual(full);
    const original = state(a);
    expect(syntaxTreeAvailable(original)).toBe(false);
    const session = original.field(asyncMarkdownSession);
    session.destroy();
    expect(sample()).toEqual({ ...full, sessionTrees: 1 });
    session.mount(original);
    expect(sample()).toEqual(full);
    expect(session.snapshot().started).toBe(1);
    expect(state(a)).toBe(original);
    releases.get(a)!();
    releases.delete(a);
    expect(sample()).toMatchObject({
      editorTrees: 1,
      indexTrees: 1,
      sessionTrees: 1,
      uniqueRoots: 1,
      accountedBytes: costs[1],
      byRole: {
        active: full.byRole.active,
        visible: zero,
        background: { ...zero, documents: 1 },
      },
    });
    const s = state(b);
    expect(
      c.updateEditor(
        b,
        s.update({
          changes: { from: s.doc.length, insert: "草稿" },
          userEvent: "input.type",
        })
      )
    ).toBe(true);
    const edited = c.getEditor(b);
    expect(sample()).toMatchObject({
      editorTrees: 1,
      indexTrees: 0,
      indexBytesByRole: { active: 0, visible: 0, background: 0 },
      sessionTrees: 0,
      uniqueRoots: 1,
    });
    expect(c.getEditor(b)).toBe(edited);
    expect(undoDepth(state(b))).toBe(1);
    expect(c.runHistory("undo")).toBe(true);
    expect(state(b).field(rawText)).toBe(docs[1].text);
    await c.closeTab(a);
    releases.get(b)!();
    releases.delete(b);
    await c.closeTab(b);
    expect(sample()).toEqual(empty);
  } finally {
    for (const release of releases.values()) release();
    c.dispose();
    setMarkdownWorkerFactory(previous);
  }
});
