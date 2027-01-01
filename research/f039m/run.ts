import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";

// Follow F-039c: use the same ESM StateFields as the desktop controller.
import { undoDepth } from "../../apps/desktop/node_modules/@codemirror/commands/dist/index.js";
import {
  ensureSyntaxTree,
  syntaxTreeAvailable,
  language,
  syntaxTree,
} from "../../apps/desktop/node_modules/@codemirror/language/dist/index.js";
import { Transaction } from "../../apps/desktop/node_modules/@codemirror/state/dist/index.js";
import type {
  Tree,
  TreeBuffer,
} from "../../apps/desktop/node_modules/@lezer/common/dist/index.js";
import {
  asyncMarkdownSession,
  setMarkdownWorkerFactory,
  type MarkdownParseSession,
} from "../../apps/desktop/src/client/async-markdown";
import { needsBackgroundParsing } from "../../apps/desktop/src/client/background-parsing";
import {
  createDocumentController,
  type DocumentTransport,
} from "../../apps/desktop/src/client/documents";
import { prepareEditorViewState } from "../../apps/desktop/src/client/editor-view-sync";
import {
  headingStructureReady,
  headingStructureState,
  headingStructureSteps,
} from "../../apps/desktop/src/client/heading-structure";
import { longLineProtection } from "../../apps/desktop/src/client/long-line-protection";
import { estimateMarkdownTreeCost } from "../../apps/desktop/src/client/markdown-cache-cost";
import { encodeMarkdownTree } from "../../apps/desktop/src/client/markdown-tree-wire";
import { rawText } from "../../apps/desktop/src/client/raw-buffer";
import type { DocumentSnapshot } from "../../apps/desktop/src/shared/documents";
import { analyzeTextFidelity } from "../../apps/desktop/src/shared/text-fidelity";

function fixture(i: number): DocumentSnapshot {
  const line = "**bold** [link](local.md) " + "abcdefghij ".repeat(21);
  const text =
    "# 文档" +
    i +
    "\n\n" +
    (i === 0 ? (line + "\n\n").repeat(2000) : "**x** ".repeat(2000)) +
    "\n\n# 尾部\n\n末段\n";
  const suffix = String(i).padStart(12, "0");
  return {
    documentId: "11111111-1111-4111-8111-" + suffix,
    handle: "22222222-2222-4222-8222-" + suffix,
    fileName: "fixture-" + i + ".md",
    revision: 1,
    text,
    hash: createHash("sha256").update(text).digest("hex"),
    fidelity: analyzeTextFidelity(text),
    byteLength: Buffer.byteLength(text),
    writeCapability: { writable: true, reason: "writable" },
  };
}
async function profile() {
  const docs = [0, 1].map(fixture);
  const ids = docs.map((doc) => doc.documentId);
  let opened = 0;
  const unexpected = () => Promise.reject(Error("unexpected operation"));
  const transport: DocumentTransport = {
    selectDocument: (request) =>
      Promise.resolve({ ...request, ok: true, snapshot: docs[opened++] }),
    readDocument: unexpected,
    cancelDocument: unexpected,
    releaseDocument: () => Promise.resolve(null),
  };
  const c = createDocumentController(
    transport,
    undefined,
    undefined,
    undefined,
    { activeDocumentInputOnly: true }
  );
  type Ticket = ReturnType<MarkdownParseSession["request"]>;
  const mounted = new Map<
    number,
    { release(): void; session: MarkdownParseSession; ticket: Ticket }
  >();
  function state(i: number) {
    const editor = c.getEditor(ids[i]);
    assert(editor);
    return editor.state;
  }
  function prepare(i: number) {
    assert(
      prepareEditorViewState(
        {
          getEditor: c.getEditor,
          updateEditor: c.updateEditor,
          canWrite: (id) =>
            c.getSnapshot().snapshot?.documentId === id && c.canWrite(id),
        },
        ids[i]
      )
    );
  }
  function focus(i: number) {
    c.activateTab(ids[i]);
    assert.equal(c.getSnapshot().snapshot?.documentId, ids[i]);
    for (const j of mounted.keys())
      if (state(j).readOnly === (i === j)) prepare(j);
  }
  async function mount(i: number) {
    assert(!mounted.has(i));
    prepare(i);
    const owner = c.registerVisibleImageView(ids[i]);
    assert(owner);
    const s = state(i);
    assert(needsBackgroundParsing(s));
    assert.equal(!!s.field(longLineProtection).length, i === 1);
    const session = s.field(asyncMarkdownSession);
    assert(session.factory);
    // Mirror asyncMarkdownLifecycle's constructor without a DOM.
    const ticket = session.request(s.doc);
    mounted.set(i, { release: owner.release, session, ticket });
    session.activate();
    await finish(i);
  }
  function unmount(i: number) {
    const view = mounted.get(i);
    assert(view);
    const previousTerminations = view.session.snapshot().terminated;
    view.session.destroy();
    view.release();
    mounted.delete(i);
    const stats = view.session.snapshot();
    assert.equal(
      stats.treeAccountedBytes +
        stats.textReferenceCount +
        stats.runningCount +
        stats.pendingCount,
      0
    );
    assert.equal(stats.started, stats.completed);
    assert.equal(stats.terminated, previousTerminations + 1);
  }
  async function finish(i: number) {
    const view = mounted.get(i);
    assert(view);
    const s = state(i);
    // Changes must enqueue their own request, even without a View.
    if (view.ticket.doc !== s.doc) {
      const stats = view.session.snapshot();
      assert.equal(stats.pendingCount + stats.runningCount, 1);
      view.ticket = view.session.request(s.doc);
    }
    const ticket = view.ticket;
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
      await Promise.race([
        ticket.promise,
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(Error("Worker timeout")), 31000);
        }),
      ]);
    } finally {
      clearTimeout(timer);
    }
    assert(ticket.tree);
    // Do not ask CodeMirror to parse again on an already complete remount.
    if (!syntaxTreeAvailable(s, s.doc.length))
      assert(ensureSyntaxTree(s, s.doc.length, 1000));
    assert(
      c.updateEditor(
        ids[i],
        s.update({ annotations: Transaction.addToHistory.of(false) })
      )
    );
  }
  function index(i: number) {
    const s = state(i);
    assert(!s.readOnly);
    if (s.field(headingStructureState)) return;
    const steps = headingStructureSteps(s);
    let next = steps.next();
    while (!next.done) next = steps.next();
    assert(
      c.updateEditor(
        ids[i],
        s.update({
          effects: headingStructureReady.of(next.value),
          annotations: Transaction.addToHistory.of(false),
        })
      )
    );
  }
  function inspect(phase: string, expected: string[], dirty = false) {
    const sources: Tree[] = [];
    const labels = ids.map((id, i) => {
      const s = state(i),
        view = mounted.get(i),
        session = s.field(asyncMarkdownSession, false);
      if (view)
        assert.equal(s.readOnly, c.getSnapshot().snapshot?.documentId !== id);
      assert.equal(
        s.field(rawText),
        docs[i].text + (dirty && i === 1 ? "草稿" : "")
      );
      assert.equal(c.isDirty(id), dirty && i === 1);
      assert.equal(undoDepth(s), Number(dirty && i === 1));
      const tree = syntaxTree(s),
        structure = s.field(headingStructureState);
      if (!s.facet(language)) {
        assert(!session && !view && !structure && !tree.length);
        return "paused";
      }
      assert(session && syntaxTreeAvailable(s, s.doc.length));
      assert.equal(tree.length, s.doc.length);
      sources.push(tree);
      if (structure) {
        assert(structure.tree === tree && structure.doc === s.doc);
        assert.equal(structure.sections.length, 2);
        sources.push(structure.tree);
      }
      let label = structure ? "indexed" : "editor";
      if (view) {
        assert(view.session === session && view.ticket.doc === s.doc);
        assert(session.request(s.doc) === view.ticket);
        const latest = view.ticket.tree;
        assert(latest);
        assert.equal(
          session.snapshot().treeAccountedBytes,
          estimateMarkdownTreeCost(latest).accountedBytes
        );
        sources.push(latest);
        if (latest !== tree) {
          assert.deepEqual(
            encodeMarkdownTree(latest),
            encodeMarkdownTree(tree)
          );
          label += "+duplicate";
        } else label += "+shared";
      } else assert.equal(session.snapshot().treeAccountedBytes, 0);
      return label;
    });
    assert.deepEqual(labels, expected);
    const roots = new Set(sources);
    // Summing per-root costs is valid only for disjoint roots in this sample.
    const owners = new Map<object, Tree>();
    for (const root of roots) {
      function visit(node: Tree | TreeBuffer) {
        for (const part of "buffer" in node
          ? [node, node.buffer.buffer]
          : [node]) {
          assert(!owners.has(part) || owners.get(part) === root);
          owners.set(part, root);
        }
        if ("children" in node) node.children.forEach(visit);
      }
      visit(root);
    }
    const costs = [...roots].map(estimateMarkdownTreeCost);
    return {
      phase,
      labels,
      references: sources.length,
      roots: roots.size,
      byReference: sources.reduce(
        (total, t) => total + estimateMarkdownTreeCost(t).accountedBytes,
        0
      ),
      byRoot: costs.reduce((total, cost) => total + cost.accountedBytes, 0),
      buffers: costs.reduce((total, cost) => total + cost.bufferBytes, 0),
    };
  }
  try {
    for (let i = 0; i < 2; i++) {
      await c.select();
      focus(i);
      await mount(i);
      index(i);
    }
    const shared = "indexed+shared";
    const rows = [inspect("both", [shared, shared])];
    unmount(1);
    rows.push(inspect("hide-active", [shared, "indexed"]));
    await mount(1);
    rows.push(inspect("remount-active", [shared, "indexed+duplicate"]));
    focus(0);
    rows.push(inspect("switch", [shared, "indexed+duplicate"]));
    unmount(1);
    rows.push(inspect("hide-passive", [shared, "paused"]));
    await mount(1);
    rows.push(inspect("remount-passive", [shared, "editor+shared"]));
    focus(1);
    index(1);
    rows.push(inspect("refocus", [shared, shared]));
    const s = state(1);
    assert(
      c.updateEditor(
        ids[1],
        s.update({
          changes: { from: s.doc.length, insert: "草稿" },
          userEvent: "input.type",
        })
      )
    );
    await finish(1);
    index(1);
    rows.push(inspect("edit", [shared, shared], true));
    assert(c.runHistory("undo"));
    await finish(1);
    index(1);
    rows.push(inspect("undo", [shared, shared]));
    focus(0);
    unmount(0);
    await mount(0);
    rows.push(inspect("remount-multiline", ["indexed+duplicate", shared]));
    for (const [i, id] of ids.entries()) {
      focus(i);
      unmount(i);
      await c.closeTab(id);
      assert(!c.getEditor(id));
    }
    assert.equal(c.getSnapshot().tabs.length, 0);
    return { bytes: docs.map((d) => d.byteLength), rows };
  } finally {
    for (const view of mounted.values()) {
      view.session.destroy();
      view.release();
    }
    c.dispose();
  }
}
const metadata: unknown = JSON.parse(
  readFileSync(
    join(dirname(process.execPath), "../Resources/version.json"),
    "utf8"
  )
);
assert(
  metadata &&
    typeof metadata === "object" &&
    "version" in metadata &&
    typeof metadata.version === "string" &&
    "hash" in metadata &&
    typeof metadata.hash === "string"
);
const previous = setMarkdownWorkerFactory(
  () =>
    new Worker(
      new URL(
        "../../apps/desktop/src/client/markdown-parser.worker.ts",
        import.meta.url
      ).href
    )
);
try {
  console.info(
    JSON.stringify(
      {
        version: metadata.version,
        build: metadata.hash,
        bun: Bun.version,
        ...(await profile()),
      },
      null,
      2
    )
  );
} finally {
  setMarkdownWorkerFactory(previous);
}
