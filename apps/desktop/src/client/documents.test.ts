import { expect, test } from "bun:test";

import { CompletionContext } from "@codemirror/autocomplete";
import { undo, undoDepth } from "@codemirror/commands";
import {
  foldedRanges,
  ensureSyntaxTree,
  language,
  syntaxTreeAvailable,
  unfoldEffect,
  foldEffect,
} from "@codemirror/language";
import { Transaction, type TransactionSpec } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

import { createMainTabRecoveryRPC } from "../bun/rpc/main-tab-recovery";
import { PACKAGED_VIEW_URL } from "../security/shell-policy";
import type { ObservationRequest } from "../shared/document-observation";
import type {
  DocumentRequest,
  DocumentResponse,
  DocumentSnapshot,
  WriteCapability,
} from "../shared/documents";
import { validMainTabCheckpointRequest, type MainTabCheckpointRequest } from "../shared/main-tab-checkpoint";
import type { MainTabRecoveryRequest, MainTabRecoveryResponse } from "../shared/main-tab-recovery";
import { READER_SNAPSHOT_MAX_BYTES } from "../shared/reader-snapshot";
import { analyzeTextFidelity } from "../shared/text-fidelity";
import type { WorkspaceRoot } from "../shared/workspace";

import { documentCapabilitySuffix } from "./document-status-label";
import {
  createDocumentController,
  CLEAN_PRIMARY_TAB_CAPTURE_LIMIT,
  isDocumentResponse,
  recoveredViewportEditorOffset,
  type DocumentTransport,
  type PrimaryTabLastClose,
  type PrimaryTabNonLastClose,
} from "./documents";
import { createEditingImagePool } from "./editing-image-pool";
import { editingImageField, editingImagesEffect } from "./editing-images";
import { reportEditorFault } from "./editor-fault";
import { currentTypedFold, editorFoldEntries } from "./editor-fold-state";
import { prepareEditorViewState } from "./editor-view-sync";
import {
  EmojiCompletionSession,
  registerEmojiCompletion,
} from "./emoji-completion";
import { names, version } from "./emoji-completion-index";
import {
  currentFoldAtSelection,
  currentFoldTarget,
  headingStructureReady,
  headingToggleTransaction,
  codeToggleTransaction,
} from "./heading-folding";
import { headingStructureSteps } from "./heading-structure";
import { summarizeImages } from "./image-summary";
import { attachMainTabActivationCheckpoint } from "./main-tab-activation-checkpoint";
import { createMainTabRecovery } from "./main-tab-recovery";
import { createMainParserLab } from "./parser-reuse-sample";
import { rawText } from "./raw-buffer";
import { sourceHighlightLab } from "./source-highlighting";
import { createFolderWorkspace } from "./workspace";

test("Emoji completion uses actual controller dirty/history and refuses stale readonly apply", async () => {
  for (const readonly of [false, true]) {
    const { controller, value } = setup();
    value.text = "\uFEFFfirst\r\n:smi\r\nend";
    value.byteLength = new TextEncoder().encode(value.text).length;
    value.fidelity = analyzeTextFidelity(value.text);
    if (readonly)
      value.writeCapability = { writable: false, reason: "readonly" };
    await controller.select();
    prepareEditorViewState(controller, value.documentId);
    let state = controller.getEditor(value.documentId)!.state;
    ensureSyntaxTree(state, state.doc.length, 1000);
    controller.updateEditor(
      value.documentId,
      state.update({
        selection: { anchor: state.doc.toString().indexOf(":smi") + 4 },
      })
    );
    const view = {
      get state() {
        return controller.getEditor(value.documentId)!.state;
      },
      compositionStarted: false,
      composing: false,
      dispatch(spec: TransactionSpec | Transaction) {
        const tr =
          spec instanceof Transaction
            ? spec
            : controller.getEditor(value.documentId)!.state.update(spec);
        controller.updateEditor(value.documentId, tr);
      },
    } as unknown as EditorView;
    const session = new EmojiCompletionSession(view, () =>
      Promise.resolve({
        names,
        version,
      })
    );
    const remove = registerEmojiCompletion(
      view,
      () =>
        controller.canWrite(value.documentId) &&
        !controller.getSnapshot().frozen
    );
    try {
      state = view.state;
      expect(state.readOnly).toBe(readonly);
      const result = await session.query(
        new CompletionContext(state, state.selection.main.head, false, view)
      );
      if (readonly) {
        expect(result).toBeNull();
        expect(controller.isDirty(value.documentId)).toBe(false);
        continue;
      }
      const completion = result!.options.find((c) => c.label === ":smile:")!;
      if (typeof completion.apply !== "function")
        throw new Error("Expected guarded apply");
      completion.apply(view, completion, result!.from, result!.to!);
      expect(controller.isDirty(value.documentId)).toBe(true);
      expect(view.state.field(rawText)).toBe(
        value.text.replace(":smi", ":smile:")
      );
      expect(undo(view)).toBe(true);
      expect(view.state.field(rawText)).toBe(value.text);
      expect(controller.isDirty(value.documentId)).toBe(false);
      controller.beginDiscard();
      const before = view.state;
      completion.apply(view, completion, result!.from, result!.to!);
      expect(view.state).toBe(before);
      controller.endDiscard();
    } finally {
      remove();
      session.destroy();
    }
  }
});

test("safe source preserves dirty revision and transfer, waits for interaction, and stays isolated on reload", async () => {
  const { controller, value } = setup();
  await controller.select();
  let editor = controller.getEditor(value.documentId)!;
  controller.updateEditor(
    value.documentId,
    editor.state.update({ changes: { from: 0, insert: "未保存" } })
  );
  editor = controller.getEditor(value.documentId)!;
  const transfer = controller.getSaveTransfer(value.documentId);
  const session = controller.getEditorFault(value.documentId)!;
  reportEditorFault(session, "presentation");
  controller.registerEditorInteraction(controller.getSnapshot().snapshot!.documentId, () => false);
  expect(controller.enterSafeSource(value.documentId, session)).toBe(false);
  controller.registerEditorInteraction(controller.getSnapshot().snapshot!.documentId, () => true);
  controller.beginDiscard();
  expect(controller.enterSafeSource(value.documentId, session)).toBe(false);
  controller.endDiscard();
  expect(controller.enterSafeSource(value.documentId, session)).toBe(true);
  expect(controller.isSafeSource(value.documentId)).toBe(true);
  expect(controller.canToggleSourceMode()).toBe(false);
  expect(controller.getEditor(value.documentId)!.revision).toBe(
    editor.revision
  );
  expect(controller.getEditor(value.documentId)!.state.field(rawText)).toBe(
    editor.state.field(rawText)
  );
  expect(controller.getSaveTransfer(value.documentId)).toBe(transfer);
  expect(controller.isDirty(value.documentId)).toBe(true);
  expect(controller.runHistory("undo")).toBe(true);
  expect(controller.getEditor(value.documentId)!.state.field(rawText)).toBe(
    value.text
  );
  await controller.reload();
  expect(controller.isSafeSource(value.documentId)).toBe(true);
  expect(controller.toggleSourceMode()).toBe(false);
  expect(controller.enterSafeSource(value.documentId, session)).toBe(false);
});

test("parser injection preserves current text and safe source respects read-only", async () => {
  const { controller, value } = setup();
  value.writeCapability = { writable: false, reason: "readonly" };
  await controller.select();
  expect(controller.injectEditorFault("parser")).toBe(true);
  const fault = controller.getEditorFault(value.documentId)!;
  expect(fault.fault).toBe("parser");
  expect(controller.enterSafeSource(value.documentId, fault)).toBe(true);
  const editor = controller.getEditor(value.documentId)!;
  expect(
    controller.updateEditor(
      value.documentId,
      editor.state.update({ changes: { from: 0, insert: "x" } })
    )
  ).toBe(false);
  expect(editor.state.field(rawText)).toBe(value.text);
  expect(controller.isDirty(value.documentId)).toBe(false);
});

test("safe source preserves available scroll but a broken geometry capture cannot prevent recovery", async () => {
  for (const broken of [false, true]) {
    const { controller, value } = setup();
    await controller.select();
    const scroll = EditorView.scrollIntoView(3);
    let sawScroll = false;
    controller.registerEditorScroll(value.documentId, () => {
      if (broken) throw new Error("private geometry error");
      return { state: controller.getEditor(value.documentId)!.state, effect: scroll };
    });
    controller.registerEditorDispatch(value.documentId, (transaction) => {
      sawScroll = transaction.effects.includes(scroll);
      controller.updateEditor(value.documentId, transaction);
    });
    const session = controller.getEditorFault(value.documentId)!;
    reportEditorFault(session, "presentation");
    expect(controller.enterSafeSource(value.documentId, session)).toBe(true);
    expect(sawScroll).toBe(!broken);
    expect(session.recoveryFailed).toBe(false);
    expect(controller.getEditor(value.documentId)!.state.field(rawText)).toBe(
      value.text
    );
  }
});

function snapshot(text = "# 中文 <script>alert(1)</script>"): DocumentSnapshot {
  return {
    handle: crypto.randomUUID(),
    documentId: crypto.randomUUID(),
    fileName: "sample.md",
    revision: 1,
    hash: "a".repeat(64),
    byteLength: new TextEncoder().encode(text).length,
    text,
    fidelity: analyzeTextFidelity(text),
    writeCapability: { writable: true, reason: "writable" },
  };
}
function result(
  request: DocumentRequest,
  value: DocumentSnapshot | null
): DocumentResponse {
  return { ...request, ok: true, snapshot: value };
}
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((done) => {
    resolve = done;
  });
  return { promise, resolve };
}
function setup(confirmDiscard?: (message: string) => Promise<boolean>, observeDocument?: DocumentTransport["observeDocument"]) {
  const value = snapshot();
  const released: string[] = [];
  const cancelled: string[] = [];
  const transport: DocumentTransport = {
    observeDocument,
    cancelDocument: (request) => {
      cancelled.push(request.requestId);
      return Promise.resolve(result(request, null));
    },
    selectDocument: (request) => Promise.resolve(result(request, value)),
    readDocument: (request) => Promise.resolve(result(request, value)),
    releaseDocument: (request) => {
      released.push(request.handle);
      return Promise.resolve(result(request, null));
    },
  };
  return {
    value,
    transport,
    released,
    cancelled,
    controller: createDocumentController(transport, confirmDiscard),
  };
}

test("source highlight counters belong to one lab across open, reload and recovery", async () => {
  const { transport, controller, value } = setup();
  const id = value.documentId;
  await controller.select();
  controller.toggleSourceMode();
  expect(controller.getEditor(id)!.state.facet(sourceHighlightLab)).toEqual([]);
  controller.dispose();
  const previous = createMainParserLab("baseline")!.options.sourceHighlightLab;
  for (const recover of [false, true]) {
    const { options } = createMainParserLab("grace")!;
    const c = createDocumentController(transport, undefined, undefined, undefined, options);
    try {
      if (recover) {
        expect(await c.adoptRecoveredPrimaryTab(
          { ...value, explicitStandalone: false }, "source", false, () => true
        )).toBe(true);
      } else {
        await c.select();
        c.toggleSourceMode();
      }
      const before = c.getEditor(id)!.state;
      expect(before.facet(sourceHighlightLab)[0]).toBe(options.sourceHighlightLab);
      expect(options.sourceHighlightLab).not.toBe(previous);
      await c.reload();
      const after = c.getEditor(id)!.state;
      expect(after).not.toBe(before);
      expect(after.facet(sourceHighlightLab)[0]).toBe(options.sourceHighlightLab);
      // Editor state alone never creates highlight decorations.
      expect(options.sourceHighlightLab.read().created).toBe(0);
    } finally {
      c.dispose();
    }
  }
});

function recoveryFixture(
  status: WorkspaceRoot["status"] = "complete",
  finish: () => Promise<unknown> = () => Promise.reject(new Error("finish reply unavailable")),
  groupItem?: (request: Extract<MainTabRecoveryRequest, { op: "group-item" }>) => Promise<unknown>,
) {
  const documents = setup();
  const saved = { ...snapshot("# 当前磁盘正文"), explicitStandalone: false };
  const expectedRootId = crypto.randomUUID();
  let root: WorkspaceRoot = {
    handle: crypto.randomUUID(), generation: 1, status, name: "测试目录",
    displayPath: "/test-directory", examined: 0, errors: 0, entries: 0,
  };
  let selected = false;
  let cancelled = false;
  const folders = createFolderWorkspace((request) => {
    if (request.op === "select" && !cancelled) selected = true;
    const envelope = { protocolVersion: 1 as const, requestId: request.requestId };
    return Promise.resolve({
      ...envelope, ok: true, roots: selected ? [root] : [], coveredHandles: [], cacheBytes: 0,
      ...(request.op === "select" && !cancelled ? { selectedRoot: { handle: root.handle, generation: root.generation } } : {}),
    });
  });
  const entered = deferred<Extract<MainTabRecoveryRequest, { op: "open" }>>();
  const reply = deferred<unknown>();
  const finished = deferred<boolean>();
  const requests: MainTabRecoveryRequest[] = [];
  const recovery = createMainTabRecovery(documents.controller, folders, (request) => {
    requests.push(request);
    if (request.op === "open") {
      entered.resolve(request);
      return reply.promise;
    }
    if (request.op === "finish") {
      finished.resolve(request.adopted);
      return finish();
    }
    if (request.op !== "group-item" || !groupItem) throw Error("unexpected group request in single recovery fixture");
    return groupItem(request);
  }, () => true);
  return {
    ...documents, folders, recovery, expectedRootId, requests, entered, reply, finished, saved,
    updateRoot: (change: Partial<WorkspaceRoot>) => { root = { ...root, ...change }; return folders.refresh(); },
    cancelPicker: () => { cancelled = true; },
    dispose: () => { recovery.cancel(); folders.dispose(); documents.controller.dispose(); },
  };
}

test("pending folder recovery waits for the same scan and publishes saved mode and pin without activation", async () => {
  const fixture = recoveryFixture("scanning");
  const { controller, saved, requests, entered, reply, finished, folders, recovery, expectedRootId } = fixture;
  const activations: string[] = [];
  const layoutChanges: string[] = [];
  const observed: { mode: string; pinned: boolean }[] = [];
  controller.subscribeActivation((entry) => activations.push(entry.documentId));
  controller.subscribePrimaryTabLayoutChange((entry) => layoutChanges.push(entry.documentId));
  controller.subscribe(() => {
    if (controller.getSnapshot().snapshot?.documentId === saved.documentId)
      observed.push({ mode: controller.getMode(saved.documentId), pinned: controller.isTabPinned(saved.documentId) });
  });
  try {
    const restoring = recovery.reselect(expectedRootId);
    await folders.refresh();
    expect(folders.getSnapshot().roots[0]?.status).toBe("scanning");
    expect(requests).toEqual([]);
    await fixture.updateRoot({ status: "complete" });
    const opening = await entered.promise;
    expect(opening).toMatchObject({ expectedRootId, root: folders.getSnapshot().roots[0].handle, generation: 1 });
    reply.resolve({ protocolVersion: 1, requestId: opening.requestId, status: "ready", snapshot: saved, mode: "source", pinned: true });
    await restoring;
    expect(await finished.promise).toBe(true);
    expect(requests).toHaveLength(2);
    expect(requests[1]).toEqual({ protocolVersion: 1, requestId: opening.requestId, op: "finish", adopted: true });
    expect(observed[0]).toEqual({ mode: "source", pinned: true });
    expect(controller.getSnapshot().snapshot).toEqual(saved);
    expect(controller.getEditor(saved.documentId)?.state.field(rawText)).toBe(saved.text);
    expect(controller.registerViewportCapture(saved.documentId, () => undefined).recover()).toBeUndefined();
    expect(activations).toEqual([]);
    expect(layoutChanges).toEqual([]);
    expect(fixture.released).toEqual([]);
    await controller.select();
    expect(activations).toEqual([fixture.value.documentId]);
    expect(controller.cycleRecentTabs()).toBe(true);
    expect(controller.getRecentTabCandidate()).toBe(saved.documentId);
    expect(controller.finishRecentTabSwitch()).toBe(true);
    expect(controller.getSnapshot().snapshot?.documentId).toBe(saved.documentId);
  } finally { fixture.dispose(); }
});

test("single recovery delivers a position to one live view without recording the automatic scroll as user movement", async () => {
  const f = recoveryFixture();
  const { controller, saved } = f;
  const position = { from: 2, offset: -4, ratio: 0.5 };
  const viewport = () => {
    const captured = controller.captureCleanPrimaryTabs(true);
    return captured.ok ? captured.tabs[0].viewport : undefined;
  };
  try {
    const restoring = f.recovery.reselect(f.expectedRootId);
    const { requestId } = await f.entered.promise;
    f.reply.resolve({ protocolVersion: 1, requestId, status: "ready", snapshot: saved, mode: "source", pinned: true, viewport: position });
    await restoring;
    const id = saved.documentId;
    const expected = controller.getEditor(id)!.state;
    const stale = controller.registerViewportCapture(id, () => undefined);
    const staleRestore = stale.recover()!;
    const owner = controller.registerViewportCapture(id, () => ({ ...position, revision: 0 }));
    const restore = owner.recover()!;
    const scroll = controller.registerEditorScroll(id, () => undefined);
    stale.release();
    expect(staleRestore.consume(expected)).toBe(false);
    expect(restore.position).toEqual(position);
    expect(restore.position).not.toBe(position);
    expect(scroll.requiresUserMovement).toBe(true);
    scroll.savePosition(expected, 200);
    owner.capture();
    expect(viewport()).toBeUndefined();
    expect(restore.consume(expected)).toBe(true);
    expect(owner.recover()).toBeUndefined();
    scroll.savePosition(expected, 200);
    owner.capture();
    expect(viewport()).toBeUndefined();
    scroll.savePosition(expected, 207);
    owner.capture();
    expect(viewport()).toBeUndefined();
    expect(controller.getScrollPosition(id)).toBe(207);
    scroll.savePosition(expected, 0, true);
    owner.capture();
    expect(viewport()).toEqual(position);
  } finally { f.dispose(); }
});

test("recovery source offsets retain BOM and map CRLF without splitting line separators or surrogate pairs", () => {
  const raw = "\uFEFFa\r\n😀z";
  expect([0, 1, 2, 4, 6, 7].map(from => recoveredViewportEditorOffset(raw, from))).toEqual([0, 1, 2, 3, 5, 6]);
  for (const from of [-1, 0.5, 3, 5, 8, 1024 * 1024])
    expect(recoveredViewportEditorOffset(raw, from)).toBeUndefined();
});

test("repeated ordinary picker cancellations keep startup recovery without rewinding activation", async () => {
  const { controller, transport } = setup();
  try {
    transport.selectDocument = request => Promise.resolve(result(request, null));
    for (const expected of [1, 2]) {
      const dialog = controller.select();
      expect(controller.waitingForStartupPicker()).toBe(true);
      expect(controller.canRestorePrimaryTab()).toBe(false);
      await dialog;
      expect(controller.waitingForStartupPicker()).toBe(false);
      expect(controller.canRestorePrimaryTab()).toBe(true);
      expect(controller.getContentSearchActivation()).toBe(expected);
    }
    await controller.selectWith(request => Promise.resolve(result(request, null)));
    expect(controller.canRestorePrimaryTab()).toBe(false);
    await controller.select();
    expect(controller.canRestorePrimaryTab()).toBe(false);
  } finally { controller.dispose(); }
});

test("stale or untrusted cancellation cannot reopen a retired startup session", async () => {
  for (const scenario of ["clear", "replacement", "invalid", "failure"] as const) {
    const { controller, value, transport } = setup();
    const gate = deferred<void>();
    try {
      transport.selectDocument = async request => {
        await gate.promise;
        if (scenario === "failure") return { ...request, ok: false, error: "CANCELLED" };
        return result(scenario === "invalid" ? { ...request, requestId: "other" } : request, null);
      };
      const dialog = controller.select();
      if (scenario === "clear") await controller.clear();
      if (scenario === "replacement") {
        transport.selectDocument = request => Promise.resolve(result(request, value));
        await controller.select();
      }
      gate.resolve();
      await dialog;
      expect(controller.canRestorePrimaryTab()).toBe(false);
      expect(controller.waitingForStartupPicker()).toBe(false);
      expect(controller.getSnapshot().snapshot).toBe(scenario === "replacement" ? value : null);
    } finally { controller.dispose(); }
  }
});

test("ordinary cancellation cannot revive an in-flight directory delivery", async () => {
  const f = recoveryFixture();
  try {
    const restoring = f.recovery.reselect(f.expectedRootId);
    const opening = await f.entered.promise;
    f.transport.selectDocument = request => Promise.resolve(result(request, null));
    await f.controller.select();
    expect(await f.finished.promise).toBe(false);
    f.reply.resolve({ protocolVersion: 1, requestId: opening.requestId, status: "ready", snapshot: f.saved, mode: "source", pinned: true });
    await restoring;
    expect(f.controller.getSnapshot().tabs).toHaveLength(0);
    expect(f.controller.canRestorePrimaryTab()).toBe(true);
    expect(f.requests).toHaveLength(2);
  } finally { f.dispose(); }
});

test("competing document open rejects a late recovery and releases through the recovery receipt only", async () => {
  const fixture = recoveryFixture();
  const { controller, saved, entered, reply, finished, requests, recovery, expectedRootId } = fixture;
  try {
    const restoring = recovery.reselect(expectedRootId);
    const opening = await entered.promise;
    await controller.select();
    expect(await finished.promise).toBe(false);
    reply.resolve({ protocolVersion: 1, requestId: opening.requestId, status: "ready", snapshot: saved, mode: "source", pinned: true });
    await restoring;
    expect(requests).toHaveLength(2);
    expect(requests[1]).toEqual({ protocolVersion: 1, requestId: opening.requestId, op: "finish", adopted: false });
    expect(controller.getSnapshot().tabs).toEqual([fixture.value]);
    expect(fixture.released).toEqual([]);
  } finally { fixture.dispose(); }
});

test("cancelled pickers and changed scan generations never issue a recovery read", async () => {
  const cancelled = recoveryFixture();
  try {
    cancelled.cancelPicker();
    await cancelled.recovery.reselect(cancelled.expectedRootId);
    expect(cancelled.folders.getSnapshot().roots).toEqual([]);
    expect(cancelled.requests).toEqual([]);
  } finally { cancelled.dispose(); }
  const changed = recoveryFixture("scanning");
  try {
    const restoring = changed.recovery.reselect(changed.expectedRootId);
    await changed.folders.refresh();
    await changed.updateRoot({ generation: 2, status: "complete" });
    await restoring;
    expect(changed.folders.getSnapshot().roots[0]?.generation).toBe(2);
    expect(changed.requests).toEqual([]);
  } finally { changed.dispose(); }
});

const checkpointTurn = () => new Promise<void>((resolve) => setTimeout(resolve, 0));

test("the same activation records once after its real capability check settles past the idle turn", async () => {
  const observed = deferred<ObservationRequest>();
  const { controller, transport, value } = setup(undefined, request => {
    if (request.active) observed.resolve(request);
    return Promise.resolve({ ok: true, requestId: request.requestId });
  });
  const reply = deferred<WriteCapability>();
  transport.checkDocumentWriteCapability = request => reply.promise.then(capability => ({ ...request, capability }));
  const requests: MainTabCheckpointRequest[] = [];
  const captures: boolean[] = [];
  let activations = 0;
  const scope = {};
  const stop = attachMainTabActivationCheckpoint({
    ...controller,
    captureCleanPrimaryTabs(includeViewport) {
      const captured = controller.captureCleanPrimaryTabs(includeViewport);
      captures.push(captured.ok);
      return captured;
    },
  }, request => {
    requests.push(request);
    return Promise.resolve({ protocolVersion: 1, status: "committed" });
  }, () => scope, { idleMs: 0 });
  const stopActivation = controller.subscribeActivation(() => { activations++; });
  try {
    await controller.select();
    const refresh = controller.refreshWriteCapability();
    await checkpointTurn();
    expect(captures).toEqual([false]);
    expect(requests).toEqual([]);

    const { active, requestId, ...binding } = await observed.promise;
    expect(active).toBe(true);
    expect(requestId).toBeTruthy();
    const beforeObservation = controller.getSnapshot();
    controller.applyExternalObservation({ ...binding, generation: 1, status: "unchanged" });
    expect(controller.getSnapshot()).not.toBe(beforeObservation);
    expect(controller.getSnapshot().tabs).toBe(beforeObservation.tabs);
    reply.resolve({ writable: true, reason: "writable" });
    await refresh;
    for (let i = 0; i < 3; i++) await checkpointTurn();
    expect(activations).toBe(1);
    expect(captures).toEqual([false, true]);
    expect(requests).toEqual([{
      protocolVersion: 1, activeIndex: 0,
      tabs: [{ handle: value.handle, documentId: value.documentId, revision: value.revision, hash: value.hash, mode: "editing", pinned: false }],
    }]);
  } finally {
    reply.resolve({ writable: false, reason: "invalid" });
    stopActivation();
    stop();
    controller.dispose();
  }
});

test("a delayed capability cannot revive a superseded or otherwise stale checkpoint intent", async () => {
  for (const disposition of ["superseded", "disposed", "invalid", "scope", "edited-and-undone"] as const) {
    const { controller, transport, value } = setup();
    const next = snapshot("# newer checkpoint target");
    const reply = deferred<WriteCapability>();
    const requests: MainTabCheckpointRequest[] = [];
    const captures: boolean[] = [];
    let scope = {};
    await controller.select();
    transport.selectDocument = request => Promise.resolve(result(request, next));
    await controller.select();
    transport.checkDocumentWriteCapability = request => reply.promise.then(capability => ({ ...request, capability }));
    const stop = attachMainTabActivationCheckpoint({
      ...controller,
      captureCleanPrimaryTabs(includeViewport) {
        const captured = controller.captureCleanPrimaryTabs(includeViewport);
        captures.push(captured.ok);
        return captured;
      },
    }, request => {
      requests.push(request);
      return Promise.resolve({ protocolVersion: 1, status: "committed" });
    }, () => scope, { idleMs: 0 });
    try {
      controller.activateTab(value.documentId);
      const refresh = controller.refreshWriteCapability();
      await checkpointTurn();
      expect(captures).toEqual([false]);
      expect(requests).toEqual([]);
      if (disposition === "superseded") {
        controller.activateTab(next.documentId);
        await checkpointTurn();
        expect(captures).toEqual([false, false]);
      }
      if (disposition === "disposed") stop();
      if (disposition === "scope") scope = {};
      if (disposition === "edited-and-undone") {
        const editor = controller.getEditor(value.documentId)!;
        controller.updateEditor(value.documentId, editor.state.update({ changes: { from: 0, insert: "draft" } }));
        expect(controller.isDirty(value.documentId)).toBe(true);
        expect(controller.runHistory("undo", value.documentId)).toBe(true);
        expect(controller.isDirty(value.documentId)).toBe(false);
      }
      reply.resolve(disposition === "invalid" ? { writable: false, reason: "invalid" } : { writable: true, reason: "writable" });
      await refresh;
      for (let i = 0; i < 3; i++) await checkpointTurn();
      if (disposition === "superseded") {
        expect(captures).toEqual([false, false, true]);
        expect(requests).toHaveLength(1);
        const sent = requests[0];
        expect("tabs" in sent && sent.tabs[sent.activeIndex].documentId).toBe(next.documentId);
      } else {
        expect(captures).toEqual([false]);
        expect(requests).toEqual([]);
      }
    } finally {
      reply.resolve({ writable: false, reason: "invalid" });
      stop();
      controller.dispose();
    }
  }
});

test("closing the last tab clears its checkpoint before a delayed capability settles", async () => {
  const { controller, transport, value } = setup();
  const reply = deferred<WriteCapability>();
  const requests: MainTabCheckpointRequest[] = [];
  const scope = {};
  transport.checkDocumentWriteCapability = request => reply.promise.then(capability => ({ ...request, capability }));
  const stop = attachMainTabActivationCheckpoint(controller, request => {
    requests.push(request);
    return Promise.resolve({ protocolVersion: 1, status: "committed" });
  }, () => scope, { idleMs: 0 });
  try {
    await controller.select();
    const refresh = controller.refreshWriteCapability();
    await checkpointTurn();
    expect(requests).toEqual([]);
    await controller.closeTab(value.documentId);
    expect(controller.getSnapshot().tabs).toEqual([]);
    await checkpointTurn();
    expect(requests).toEqual([{ protocolVersion: 1, op: "clear" }]);
    reply.resolve({ writable: true, reason: "writable" });
    await refresh;
    for (let i = 0; i < 3; i++) await checkpointTurn();
    expect(requests).toEqual([{ protocolVersion: 1, op: "clear" }]);
  } finally {
    reply.resolve({ writable: false, reason: "invalid" });
    stop();
    controller.dispose();
  }
});

test("quiet user viewport checkpoints coalesce without activation and reject stale or dirty owners", async () => {
  const { controller, value } = setup();
  value.explicitStandalone = false;
  await controller.select();
  const requests: MainTabCheckpointRequest[] = [];
  const scope = {};
  const stop = attachMainTabActivationCheckpoint(controller, request => {
    requests.push(request);
    return Promise.resolve({ protocolVersion: 1, status: "committed" });
  }, () => scope, { idleMs: 0, includeViewport: true });
  let geometry = { from: 1, offset: -1, ratio: 0.2 };
  let measures = 0;
  const owner = controller.registerViewportCapture(value.documentId, () => {
    measures++;
    return { ...geometry, revision: controller.getEditor(value.documentId)!.revision };
  });
  const expected = controller.getEditor(value.documentId)!.state;
  try {
    owner.capture(); // ordinary automatic capture does not enqueue persistence
    await checkpointTurn();
    expect(requests).toEqual([]);
    // A prior automatic measurement was never published: a confirmed user
    // intent may still record it. Only acknowledged writes are deduplicated.
    owner.checkpoint(expected);
    await checkpointTurn();
    expect(requests).toHaveLength(1);
    requests.length = 0;
    geometry = { from: 2, offset: -2, ratio: 0.4 };
    owner.checkpoint(expected);
    geometry = { from: 3, offset: -3, ratio: 0.6 };
    owner.checkpoint(expected);
    await checkpointTurn();
    expect(requests).toHaveLength(1);
    expect(requests[0]).toMatchObject({ tabs: [{ viewport: geometry }] });
    owner.checkpoint(expected);
    await checkpointTurn();
    expect(requests).toHaveLength(1);
    let blocked = true;
    const interaction = controller.registerEditorInteraction(value.documentId, () => !blocked);
    geometry = { from: 4, offset: -4, ratio: 0.8 };
    const count = measures;
    owner.checkpoint(expected);
    expect(measures).toBe(count);
    blocked = false;
    interaction.release();
    controller.updateEditor(value.documentId, expected.update({ changes: { from: 0, insert: "draft" } }));
    owner.checkpoint(expected);
    owner.checkpoint(controller.getEditor(value.documentId)!.state);
    expect(measures).toBe(count);
    await checkpointTurn();
    expect(requests).toHaveLength(1);
    owner.release();
    controller.dispose();
    owner.checkpoint(expected);
    expect(measures).toBe(count);
  } finally { stop(); controller.dispose(); }
});

test("ordinary checkpoint sends only measured viewports and records returning to the top", async () => {
  const { controller, transport, value: a } = setup();
  const b = snapshot("# second document");
  const requests: MainTabCheckpointRequest[] = [];
  const scope = {};
  const stop = attachMainTabActivationCheckpoint(controller, (request) => {
    expect(validMainTabCheckpointRequest(request)).toBe(true);
    requests.push(request);
    return Promise.resolve({ protocolVersion: 1, status: "committed" });
  }, () => scope, { idleMs: 0, includeViewport: true });
  try {
    await controller.select();
    let geometry = { from: 5, offset: -2.5, ratio: 0.5 };
    let measures = 0;
    controller.registerViewportCapture(a.documentId, () => {
      measures++;
      return { ...geometry, revision: 0 };
    });
    await checkpointTurn();
    expect(measures).toBe(0);
    expect(requests[requests.length - 1]).toMatchObject({ activeIndex: 0, tabs: [{ documentId: a.documentId }] });
    transport.selectDocument = request => Promise.resolve(result(request, b));
    await controller.select();
    controller.registerViewportCapture(b.documentId, () => ({ from: 0, offset: 0, ratio: 0, revision: 0 }));
    const departureMeasures = measures;
    await checkpointTurn();
    const first = requests[requests.length - 1];
    expect(measures).toBe(departureMeasures);
    expect(first).toMatchObject({ activeIndex: 1, tabs: [{ documentId: a.documentId, viewport: geometry }, { documentId: b.documentId }] });
    expect(first && "tabs" in first && first.tabs[1].viewport).toBeUndefined();

    controller.activateTab(a.documentId);
    await checkpointTurn();
    const untouched = requests[requests.length - 1];
    expect(untouched && "tabs" in untouched && untouched.tabs[1].viewport).toBeUndefined();
    geometry = { from: 0, offset: 0, ratio: 0 };
    controller.activateTab(b.documentId);
    await checkpointTurn();
    expect(requests[requests.length - 1]).toMatchObject({ activeIndex: 1, tabs: [{ documentId: a.documentId, viewport: geometry }, { documentId: b.documentId }] });
    const editorB = controller.getEditor(b.documentId)!.state;
    const scroll = controller.registerEditorScroll(b.documentId, () => undefined);
    scroll.savePosition(editorB, 120);
    scroll.savePosition(editorB, 0);
    controller.activateTab(a.documentId);
    await checkpointTurn();
    expect(requests[requests.length - 1]).toMatchObject({ activeIndex: 0, tabs: [{ documentId: a.documentId }, { documentId: b.documentId, viewport: geometry }] });

    await controller.closeTab(b.documentId);
    await checkpointTurn();
    const last = requests[requests.length - 1];
    expect(last && "tabs" in last && last.tabs.map(tab => tab.documentId)).toEqual([a.documentId]);
    expect(controller.getViewport(b.documentId)).toBeUndefined();
  } finally { stop(); controller.dispose(); }
});

test("checkpoint positions belong to the measured buffer revision, editor session and grant", async () => {
  const { controller, transport, value } = setup();
  const id = value.documentId;
  const viewport = { from: 2, offset: 0.5, ratio: 0.25 };
  const checkpointPosition = () => {
    const capture = controller.captureCleanPrimaryTabs(true);
    return capture.ok ? capture.tabs[0]?.viewport : undefined;
  };
  try {
    await controller.select();
    const initial = controller.registerViewportCapture(id, () => ({ ...viewport, revision: controller.getEditor(id)!.revision }));
    initial.capture();
    expect(checkpointPosition()).toEqual(viewport);
    const legacy = controller.captureCleanPrimaryTabs();
    expect(legacy.ok && "viewport" in legacy.tabs[0]).toBe(false);
    const former = controller.captureCleanPrimaryTabs(true);
    initial.capture();
    expect(former.ok && former.current()).toBe(false);
    const editor = controller.getEditor(id)!.state;
    controller.updateEditor(id, editor.update({ changes: { from: 0, insert: "dirty" } }));
    expect(controller.captureCleanPrimaryTabs(true).ok).toBe(false);
    expect(controller.runHistory("undo")).toBe(true);
    expect(checkpointPosition()).toBeUndefined();
    initial.capture();
    expect(checkpointPosition()).toEqual(viewport);
    await controller.reload();
    initial.capture();
    expect(checkpointPosition()).toBeUndefined();
    const reloaded = controller.registerViewportCapture(id, () => ({ ...viewport, revision: 0 }));
    reloaded.capture();
    expect(checkpointPosition()).toEqual(viewport);
    transport.selectDocument = request => Promise.resolve(result(request, { ...value, handle: crypto.randomUUID() }));
    await controller.select();
    expect(checkpointPosition()).toBeUndefined();
  } finally { controller.dispose(); }
});

test("rapid close and reopen resets retained-grant positions until that exact reset commits", async () => {
  const { controller, transport, value: a } = setup();
  const b = snapshot("# other tab");
  const requests: MainTabCheckpointRequest[] = [];
  const scope = {};
  const committed = { protocolVersion: 1, status: "committed" };
  let response = Promise.resolve<unknown>(committed);
  const stop = attachMainTabActivationCheckpoint(controller, (request) => {
    requests.push(request);
    return response;
  }, () => scope, { idleMs: 0, includeViewport: true });
  const latest = () => requests[requests.length - 1];
  try {
    await controller.select();
    const entry = controller.getSnapshot().entries[0];
    const viewport = { from: 4, offset: -1.5, ratio: 0.6 };
    controller.registerViewportCapture(a.documentId, () => ({ ...viewport, revision: 0 }));
    transport.selectDocument = request => Promise.resolve(result(request, b));
    await controller.select();
    await checkpointTurn();
    expect(latest()).toMatchObject({ tabs: [{ documentId: a.documentId, viewport }, { documentId: b.documentId }] });

    const lost = deferred<unknown>();
    response = lost.promise;
    await controller.closeTab(a.documentId);
    await controller.activate(entry);
    await checkpointTurn();
    const reopened = latest();
    expect(reopened).toMatchObject({ activeIndex: 1, tabs: [{ documentId: b.documentId }, { documentId: a.documentId, handle: a.handle, resetViewport: true }] });
    expect("tabs" in reopened && reopened.tabs[1].viewport).toBeUndefined();
    lost.resolve({ protocolVersion: 1, status: "unknown" });
    await checkpointTurn();

    const old = deferred<unknown>();
    response = old.promise;
    controller.activateTab(a.documentId);
    await checkpointTurn();
    expect(latest()).toEqual(reopened);
    const beforeCloseAgain = requests.length;
    await controller.closeTab(a.documentId);
    await controller.activate(entry);
    response = Promise.resolve(committed);
    old.resolve(committed);
    await checkpointTurn();
    await checkpointTurn();
    expect(requests).toHaveLength(beforeCloseAgain + 1);
    expect(latest()).toEqual(reopened);
    const acknowledged = controller.captureCleanPrimaryTabs(true);
    expect(acknowledged.ok && acknowledged.tabs[1].resetViewport).toBeUndefined();
    const measured = controller.registerViewportCapture(a.documentId, () => ({ ...viewport, revision: 0 }));
    measured.capture();
    controller.activateTab(b.documentId);
    await checkpointTurn();
    const written = latest();
    expect(written).toMatchObject({ activeIndex: 0, tabs: [{ documentId: b.documentId }, { documentId: a.documentId, viewport }] });
    expect("tabs" in written && written.tabs[1].resetViewport).toBeUndefined();
  } finally { stop(); controller.dispose(); }
});

function multiRootRecoveryFixture(required = 3) {
  const docs = setup();
  const expected = Array.from({ length: 3 }, (_, index) => ({
    id: crypto.randomUUID(), handle: crypto.randomUUID(), path: `/root-${index}`,
    tab: { ...snapshot(`# root ${index}`), explicitStandalone: false, locationId: crypto.randomUUID(), displayPath: `/root-${index}/shared.md` },
  }));
  let picked: number | null = null;
  let roots: WorkspaceRoot[] = [];
  const folders = createFolderWorkspace((request) => {
    let selectedRoot;
    if (request.op === "clear") roots = [];
    if (request.op === "select" && picked !== null) {
      const selected = expected[picked];
      if (!roots.some(root => root.handle === selected.handle)) {
        roots = [...roots, { handle: selected.handle, generation: 1, name: selected.path, displayPath: selected.path, status: "complete", errors: 0, entries: 0, examined: 0 }];
        selectedRoot = { handle: selected.handle, generation: 1 };
      }
    }
    return Promise.resolve({ protocolVersion: 1, requestId: request.requestId, ok: true, roots, coveredHandles: [], cacheBytes: 0,
      ...(selectedRoot ? { selectedRoot } : {}) });
  });
  const requests: MainTabRecoveryRequest[] = [];
  const respond = (request: MainTabRecoveryRequest) => {
    const envelope = { protocolVersion: 1, requestId: request.requestId };
    if (request.op === "open-multi" && request.roots.length === required)
      return { ...envelope, status: "group", count: required, activeIndex: 1 };
    if (request.op === "group-item")
      return { ...envelope, status: "group-item", index: request.index, snapshot: expected[request.index].tab, mode: "editing", pinned: false };
    return { ...envelope, status: request.op === "finish" ? "finished" : "rejected" };
  };
  let custom: ((request: MainTabRecoveryRequest) => Promise<unknown> | undefined) | undefined;
  const recovery = createMainTabRecovery(docs.controller, folders, (request) => {
    requests.push(request);
    return custom?.(request) ?? Promise.resolve(respond(request));
  }, () => true);
  return {
    ...docs, recovery, folders, expected, requests,
    reselect(target: number, choice: number | null = target) {
      picked = choice;
      return recovery.reselect(expected[target].id, expected[target].path);
    },
    rescan(index: number) {
      roots = roots.map(root => root.handle === expected[index].handle ? { ...root, generation: root.generation + 1 } : root);
      return folders.refresh();
    },
    intercept(handler: NonNullable<typeof custom>) { custom = handler; },
    dispose() { recovery.cancel(); folders.dispose(); docs.controller.dispose(); },
  };
}

test("multi-root recovery retains valid selections across cancellation and rejected incomplete sets", async () => {
  const f = multiRootRecoveryFixture();
  try {
    await f.reselect(0);
    const firstRequestCount = f.requests.length;
    await f.reselect(1, null);
    expect(f.requests).toHaveLength(firstRequestCount);
    expect(f.folders.getSnapshot().roots).toHaveLength(1);
    await f.reselect(1);
    expect(f.controller.getSnapshot().tabs).toEqual([]);
    expect(f.requests.filter(request => request.op === "group-item")).toEqual([]);
    await f.reselect(2);
    const attempts = f.requests.filter(request => request.op === "open-multi");
    expect(attempts.map(request => request.roots)).toEqual([2, 3].map(count => f.expected.slice(0, count).map(({ handle, id }) => ({ root: handle, generation: 1, expectedRootId: id }))));
    expect(f.requests.filter(request => request.op === "group-item").map(request => request.index)).toEqual([0, 1, 2]);
    expect(f.controller.getSnapshot().tabs).toEqual(f.expected.map(root => root.tab));
    expect(f.controller.getSnapshot().snapshot).toBe(f.expected[1].tab);
  } finally { f.dispose(); }
});

test("ordinary cancellation preserves the first root before selecting the second", async () => {
  const f = multiRootRecoveryFixture(2);
  try {
    await f.reselect(0);
    f.transport.selectDocument = request => Promise.resolve(result(request, null));
    await f.controller.select();
    await f.reselect(1);
    expect(f.controller.getSnapshot().tabs).toEqual(f.expected.slice(0, 2).map(root => root.tab));
  } finally { f.dispose(); }
});

test("wrong folder, changed generation and prior document prevent a multi-root admission", async () => {
  for (const invalidate of ["wrong-folder", "rescan", "document", "clear"] as const) {
    const f = multiRootRecoveryFixture(2);
    try {
      if (invalidate === "wrong-folder") await f.reselect(0, 2);
      else {
        await f.reselect(0);
        if (invalidate === "rescan") await f.rescan(0);
        if (invalidate === "document") await f.controller.select();
        if (invalidate === "clear") { f.recovery.cancel(); await f.controller.clear(f.folders.clear); }
      }
      const count = f.requests.length;
      await f.reselect(1);
      expect(f.requests).toHaveLength(count);
      expect(f.requests.some(request => request.op === "open-multi")).toBe(false);
      expect(f.folders.getSnapshot().roots).toHaveLength(invalidate === "clear" ? 1 : 2);
      expect(f.controller.getSnapshot().tabs).toEqual(invalidate === "document" ? [f.value] : []);
    } finally { f.dispose(); }
  }
});

test("a superseded recovery releases before the next admission and late replies cannot adopt", async () => {
  for (const acknowledged of [true, false]) {
    const f = multiRootRecoveryFixture(2);
    const firstOpen = deferred<string>();
    const oldResponse = deferred<unknown>();
    const cleanup = deferred<unknown>();
    const cleanupStarted = deferred<void>();
    let oldId: string | undefined;
    f.intercept(request => {
      if (request.op === "open") {
        oldId = request.requestId;
        firstOpen.resolve(request.requestId);
        return oldResponse.promise;
      }
      if (request.op === "finish" && request.requestId === oldId) {
        cleanupStarted.resolve();
        return cleanup.promise;
      }
    });
    try {
      const old = f.reselect(0);
      const requestId = await firstOpen.promise;
      const next = f.reselect(1);
      await cleanupStarted.promise;
      await f.folders.refresh();
      expect(f.folders.getSnapshot().roots).toHaveLength(2);
      expect(f.requests.map(request => request.op)).toEqual(["open", "finish"]);
      cleanup.resolve({ protocolVersion: 1, requestId, status: acknowledged ? "finished" : "unknown" });
      await next;
      expect(f.requests.some(request => request.op === "open-multi")).toBe(acknowledged);
      oldResponse.resolve({ protocolVersion: 1, requestId, status: "ready", snapshot: f.expected[2].tab, mode: "source", pinned: true });
      await old;
      expect(f.requests.filter(request => request.op === "finish" && request.requestId === requestId)).toEqual([
        { protocolVersion: 1, requestId, op: "finish", adopted: false },
      ]);
      expect(f.controller.getSnapshot().tabs).toEqual(acknowledged ? f.expected.slice(0, 2).map(root => root.tab) : []);
    } finally { f.dispose(); }
  }
});

test("the real Bun RPC confirms a clean single-root rejection before the client sends a multi-root open", async () => {
  for (const clean of [true, false]) {
    const f = multiRootRecoveryFixture(2);
    const firstResponse = deferred<MainTabRecoveryResponse>();
    const cleanupResponse = deferred<MainTabRecoveryResponse>();
    const deliverCleanup = deferred<void>();
    const rejected = { status: "rejected", reason: "unavailable" } as const;
    let firstId: string | undefined;
    const close = () => Promise.resolve();
    const rpc = createMainTabRecoveryRPC(true, () => true,
      () => ({ read: () => Promise.resolve(rejected), close }), undefined,
      () => ({ read: () => Promise.resolve(clean ? rejected : { status: "unknown", reason: "release" }), close }),
      () => ({
        read: () => Promise.resolve({ status: "ready", activeIndex: 1,
          tabs: f.expected.slice(0, 2).map(({ tab }, index) => ({ snapshot: tab, mode: index === 0 ? "source" : "editing", pinned: index === 0 })),
          ownership: { status: "valid", data: { tabs: [], activeIndex: null }, current: () => true },
          current: () => true, revalidate: () => Promise.resolve(true), release: () => Promise.resolve("released"),
        }),
        close,
      }));
    rpc.ready({ data: { detail: PACKAGED_VIEW_URL } });
    f.intercept(async (request) => {
      if (request.op === "open") firstId = request.requestId;
      const reply = await rpc.request(request);
      if (request.op === "open") firstResponse.resolve(reply);
      if (request.op === "finish" && request.requestId === firstId) {
        cleanupResponse.resolve(reply);
        await deliverCleanup.promise;
      }
      return reply;
    });
    try {
      const first = f.reselect(0);
      const opening = await firstResponse.promise;
      expect(opening.status).toBe(clean ? "rejected" : "unknown");
      expect(await cleanupResponse.promise).toEqual({ protocolVersion: 1, requestId: opening.requestId, status: clean ? "finished" : "unknown" });
      const second = f.reselect(1);
      await f.folders.refresh();
      expect(f.folders.getSnapshot().roots).toHaveLength(2);
      expect(f.requests.map(request => request.op)).toEqual(["open", "finish"]);
      deliverCleanup.resolve();
      await Promise.all([first, second]);
      expect(f.requests.map(request => request.op)).toEqual(clean
        ? ["open", "finish", "open-multi", "group-item", "group-item", "finish"] : ["open", "finish"]);
      expect(f.controller.getSnapshot().tabs).toEqual(clean ? f.expected.slice(0, 2).map(root => root.tab) : []);
    } finally { deliverCleanup.resolve(); f.dispose(); rpc.dispose(); }
  }
});

function groupRecoveryFixture(count = 2) {
  type ItemRequest = Extract<MainTabRecoveryRequest, { op: "group-item" }>;
  const asked = Array.from({ length: count }, () => deferred<ItemRequest>());
  const responses = Array.from({ length: count }, () => deferred<unknown>());
  const acknowledgement = deferred<unknown>();
  const f = recoveryFixture("complete", () => acknowledgement.promise, (request) => {
    asked[request.index].resolve(request);
    return responses[request.index].promise;
  });
  const tabs = Array.from({ length: count }, (_, index) => ({
    ...snapshot(`# 文档 ${index} 当前正文`), fileName: `${index}.md`,
    explicitStandalone: false, locationId: crypto.randomUUID(), displayPath: `/test-directory/${index}.md`,
  }));
  const begin = async (activeIndex = 1) => {
    const restoring = f.recovery.reselect(f.expectedRootId);
    const open = await f.entered.promise;
    f.reply.resolve({ protocolVersion: 1, requestId: open.requestId, status: "group", count, activeIndex });
    return { restoring, requestId: open.requestId };
  };
  const replyItem = async (index: number, changes: Record<string, unknown> = {}) => {
    const item = await asked[index].promise;
    responses[index].resolve({ protocolVersion: 1, requestId: item.requestId, status: "group-item", index,
      snapshot: tabs[index], mode: index === 0 ? "source" : "editing", pinned: index === 0, ...changes });
  };
  return { ...f, tabs, begin, replyItem, asked, acknowledgement };
}

test("group positions wait for their own active view and cannot cross a close or editor reload", async () => {
  const f = groupRecoveryFixture();
  const { controller } = f;
  const [first, second] = f.tabs;
  const firstViewport = { from: 1024 * 1024, offset: -4.5, ratio: 0.8 };
  const secondViewport = { from: 1, offset: 4, ratio: 0.2 };
  try {
    const { restoring, requestId } = await f.begin();
    await f.replyItem(0, { viewport: firstViewport });
    await f.replyItem(1, { viewport: secondViewport });
    expect(await f.finished.promise).toBe(true);
    f.acknowledgement.resolve({ protocolVersion: 1, requestId, status: "finished" });
    await restoring;
    const firstView = controller.registerViewportCapture(first.documentId, () => undefined);
    const secondView = controller.registerViewportCapture(second.documentId, () => undefined);
    expect(firstView.recover()).toBeUndefined();
    const secondRestore = secondView.recover()!;
    expect(secondRestore.position).toEqual(secondViewport);
    controller.activateTab(first.documentId);
    expect(controller.getSnapshot().snapshot?.documentId).toBe(first.documentId);
    expect(secondRestore.consume(controller.getEditor(second.documentId)!.state)).toBe(false);
    const firstRestore = firstView.recover()!;
    expect(firstRestore.position).toEqual(firstViewport);
    await controller.closeTab(second.documentId);
    expect(secondView.recover()).toBeUndefined();
    expect(secondRestore.consume(controller.getEditor(first.documentId)!.state)).toBe(false);
    const oldFirstEditor = controller.getEditor(first.documentId)!.state;
    f.transport.readDocument = request => Promise.resolve(result(request, first));
    await controller.reload();
    expect(firstRestore.consume(oldFirstEditor)).toBe(false);
    expect(controller.registerViewportCapture(first.documentId, () => undefined).recover()).toBeUndefined();
  } finally { f.dispose(); }
});

test("recovery publishes two ordered tabs together, initializes only the active parser, and seeds local switching", async () => {
  const f = groupRecoveryFixture();
  const { controller, tabs } = f;
  const publications: string[][] = [];
  const activations: string[] = [];
  let layouts = 0;
  controller.subscribe(() => publications.push(controller.getSnapshot().tabs.map(tab => tab.documentId)));
  controller.subscribeActivation((target) => activations.push(target.documentId));
  controller.subscribePrimaryTabLayoutChange(() => { layouts++; });
  try {
    const { restoring, requestId } = await f.begin();
    await f.replyItem(0);
    await f.asked[1].promise;
    expect(controller.getSnapshot().tabs).toEqual([]);
    expect(controller.getEditor(tabs[0].documentId)).toBeUndefined();
    await f.replyItem(1);
    expect(await f.finished.promise).toBe(true);
    expect(publications.filter(ids => ids.length)).toEqual([tabs.map(tab => tab.documentId)]);
    expect(controller.getSnapshot().snapshot).toBe(tabs[1]);
    expect(controller.getVisualTabs()).toEqual(tabs);
    expect(controller.getSnapshot().entries.every(entry => !("text" in entry))).toBe(true);
    expect(controller.getMode(tabs[0].documentId)).toBe("source");
    expect(controller.getMode(tabs[1].documentId)).toBe("editing");
    expect(controller.isTabPinned(tabs[0].documentId)).toBe(true);
    expect(controller.isTabPinned(tabs[1].documentId)).toBe(false);
    expect(controller.getEditor(tabs[0].documentId)?.state.facet(language)).toBeNull();
    expect(controller.getEditor(tabs[1].documentId)?.state.facet(language)).not.toBeNull();
    expect(activations).toEqual([]);
    expect(layouts).toBe(0);
    expect(f.recovery.settlementForRecord(tabs[0])).toBeDefined();
    expect(f.recovery.settlementForRecord(tabs[1])).toBeDefined();
    expect(f.recovery.settlementForRecord(f.value)).toBeUndefined();
    expect(controller.cycleRecentTabs()).toBe(true);
    expect(controller.getRecentTabCandidate()).toBe(tabs[0].documentId);
    expect(controller.finishRecentTabSwitch()).toBe(true);
    expect(controller.getSnapshot().snapshot?.text).toBe(tabs[0].text);
    expect(controller.getEditor(tabs[0].documentId)?.state.facet(language)).not.toBeNull();
    expect(controller.getEditor(tabs[1].documentId)?.state.facet(language)).toBeNull();
    f.acknowledgement.resolve({ protocolVersion: 1, requestId, status: "finished" });
    await restoring;
    expect(f.recovery.settlementForRecord(tabs[0])).toBeUndefined();
    expect(f.requests.map(request => request.op === "group-item" ? request.index : request.op)).toEqual(["open", 0, 1, "finish"]);
  } finally { f.dispose(); }
});

test("group recovery rejects invalid later items, overlapping identities and impossible pin order without publishing a tab", async () => {
  for (const makeChanges of [
    () => ({ status: "unknown" }),
    () => ({ index: 0 }),
    () => ({ requestId: crypto.randomUUID() }),
    (tabs: DocumentSnapshot[]) => ({ snapshot: { ...tabs[1], handle: tabs[0].handle } }),
    (tabs: DocumentSnapshot[]) => ({ snapshot: { ...tabs[1], documentId: tabs[0].documentId } }),
    (tabs: DocumentSnapshot[]) => ({ snapshot: { ...tabs[1], locationId: tabs[0].locationId } }),
    (tabs: DocumentSnapshot[]) => ({ snapshot: { ...tabs[1], displayPath: tabs[0].displayPath } }),
    () => ({ pinned: true }),
  ]) {
    const f = groupRecoveryFixture();
    try {
      const { restoring, requestId } = await f.begin(0);
      await f.replyItem(0, { pinned: false });
      await f.replyItem(1, makeChanges(f.tabs));
      expect(await f.finished.promise).toBe(false);
      f.acknowledgement.resolve({ protocolVersion: 1, requestId, status: "finished" });
      await restoring;
      expect(f.controller.getSnapshot().tabs).toEqual([]);
      expect(f.released).toEqual([]);
    } finally { f.dispose(); }
  }
});

test("a competing open during group delivery cancels once and keeps a late second body out of the editor", async () => {
  const f = groupRecoveryFixture();
  try {
    const { restoring, requestId } = await f.begin();
    await f.replyItem(0);
    await f.asked[1].promise;
    await f.controller.select();
    expect(await f.finished.promise).toBe(false);
    await f.replyItem(1);
    f.acknowledgement.resolve({ protocolVersion: 1, requestId, status: "finished" });
    await restoring;
    expect(f.controller.getSnapshot().tabs).toEqual([f.value]);
    expect(f.released).toEqual([]);
    expect(f.requests.filter(request => request.op === "finish")).toEqual([{ protocolVersion: 1, requestId, op: "finish", adopted: false }]);
  } finally { f.dispose(); }
});

test("closing all recovered tabs during group handoff sends only the final clear after settlement", async () => {
  const f = groupRecoveryFixture(4);
  const requests: MainTabCheckpointRequest[] = [];
  const scope = {};
  const stop = attachMainTabActivationCheckpoint(f.controller, (request) => {
    requests.push(request);
    return Promise.resolve({ protocolVersion: 1, status: "committed" });
  }, () => scope, { idleMs: 0, settlementForRecord: f.recovery.settlementForRecord, settlementForClose: f.recovery.settlementForClose });
  try {
    const { restoring, requestId } = await f.begin(3);
    for (let index = 0; index < f.tabs.length; index++) await f.replyItem(index);
    expect(await f.finished.promise).toBe(true);
    await f.controller.closeActive();
    expect(f.controller.getSnapshot().snapshot?.documentId).toBe(f.tabs[2].documentId);
    await checkpointTurn();
    expect(requests).toEqual([]);
    for (let index = 0; index < 3; index++) await f.controller.closeActive();
    expect(f.controller.getSnapshot().tabs).toEqual([]);
    await checkpointTurn();
    expect(requests).toEqual([]);
    f.acknowledgement.resolve({ protocolVersion: 1, requestId, status: "finished" });
    await restoring;
    await checkpointTurn();
    expect(requests).toEqual([{ protocolVersion: 1, op: "clear" }]);
  } finally { stop(); f.dispose(); }
});

test("maximum recovered group publishes once with its saved active index and window-only switching order", async () => {
  const f = groupRecoveryFixture(CLEAN_PRIMARY_TAB_CAPTURE_LIMIT);
  const activeIndex = 21;
  const published: number[] = [];
  let activations = 0;
  f.controller.subscribe(() => published.push(f.controller.getSnapshot().tabs.length));
  f.controller.subscribeActivation(() => { activations++; });
  try {
    const { restoring, requestId } = await f.begin(activeIndex);
    for (let index = 0; index < f.tabs.length; index++) {
      expect(f.controller.getSnapshot().tabs).toEqual([]);
      await f.replyItem(index, { pinned: index < 2, mode: index === activeIndex ? "source" : "editing" });
    }
    expect(await f.finished.promise).toBe(true);
    expect(published).toEqual([CLEAN_PRIMARY_TAB_CAPTURE_LIMIT]);
    expect(f.controller.getVisualTabs()).toEqual(f.tabs);
    expect(f.controller.getSnapshot().snapshot).toBe(f.tabs[activeIndex]);
    expect(f.controller.getMode(f.tabs[activeIndex].documentId)).toBe("source");
    expect(f.controller.isTabPinned(f.tabs[1].documentId)).toBe(true);
    expect(f.controller.isTabPinned(f.tabs[2].documentId)).toBe(false);
    expect(activations).toBe(0);
    expect(f.controller.cycleRecentTabs()).toBe(true);
    expect(f.controller.getRecentTabCandidate()).toBe(f.tabs[0].documentId);
    expect(f.controller.cycleRecentTabs()).toBe(true);
    expect(f.controller.getRecentTabCandidate()).toBe(f.tabs[1].documentId);
    f.acknowledgement.resolve({ protocolVersion: 1, requestId, status: "finished" });
    await restoring;
    expect(f.requests.filter(request => request.op === "group-item").map(request => request.index)).toEqual(f.tabs.map((_, index) => index));
  } finally { f.dispose(); }
});

test("a user action between group preparations stops further reads and discards every staged editor", async () => {
  const f = groupRecoveryFixture(4);
  try {
    const { restoring, requestId } = await f.begin();
    await f.asked[0].promise;
    const competing = checkpointTurn().then(() => f.controller.select());
    await f.replyItem(0);
    await competing;
    expect(await f.finished.promise).toBe(false);
    f.acknowledgement.resolve({ protocolVersion: 1, requestId, status: "finished" });
    await restoring;
    expect(f.requests.filter(request => request.op === "group-item").map(request => request.index)).toEqual([0]);
    expect(f.controller.getSnapshot().tabs).toEqual([f.value]);
    expect(f.controller.getEditor(f.tabs[0].documentId)).toBeUndefined();
    expect(f.released).toEqual([]);
  } finally { f.dispose(); }
});

function closingRecoveryFixture(closeOnAdoption = true) {
  const acknowledgement = deferred<unknown>();
  const fixture = recoveryFixture("complete", () => acknowledgement.promise);
  const { recovery, controller, saved } = fixture;
  const requests: MainTabCheckpointRequest[] = [];
  const scope = {};
  const unsubscribe = attachMainTabActivationCheckpoint(controller, (request) => {
    requests.push(request);
    return Promise.resolve({ protocolVersion: 1, status: "committed" });
  }, () => scope, { idleMs: 0, settlementForRecord: recovery.settlementForRecord, settlementForClose: recovery.settlementForClose });
  let closeStarted = false;
  controller.subscribe(() => {
    if (!closeOnAdoption || closeStarted || controller.getSnapshot().snapshot?.documentId !== saved.documentId) return;
    closeStarted = true;
    void controller.closeActive();
  });
  async function adoptBeforeConfirmation() {
    const restoring = recovery.reselect(fixture.expectedRootId);
    const open = await fixture.entered.promise;
    fixture.reply.resolve({ protocolVersion: 1, requestId: open.requestId, status: "ready", snapshot: saved, mode: "source", pinned: true });
    expect(await fixture.finished.promise).toBe(true);
    return { restoring, requestId: open.requestId };
  }
  return {
    ...fixture, acknowledgement, checkpointRequests: requests, adoptBeforeConfirmation,
    async closeBeforeConfirmation() {
      const pending = await adoptBeforeConfirmation();
      expect(closeStarted).toBe(true);
      expect(controller.getSnapshot().tabs).toEqual([]);
      await checkpointTurn();
      expect(requests).toEqual([]);
      return pending;
    },
    dispose: () => { unsubscribe(); fixture.dispose(); },
  };
}

test("closing the recovered last tab before delivery acknowledgement clears only after matching finish", async () => {
  const f = closingRecoveryFixture();
  try {
    const { restoring, requestId } = await f.closeBeforeConfirmation();
    f.acknowledgement.resolve({ protocolVersion: 1, requestId, status: "finished" });
    await restoring;
    await checkpointTurn();
    expect(f.checkpointRequests).toEqual([{ protocolVersion: 1, op: "clear" }]);
  } finally { f.dispose(); }
});

test("reactivating the recovered tab does not send a byte-identical write before its claim settles", async () => {
  const acknowledgement = deferred<unknown>();
  const f = recoveryFixture("complete", () => acknowledgement.promise);
  let claimed = false;
  let invalidated = false;
  let cleared = false;
  const scope = {};
  const unsubscribe = attachMainTabActivationCheckpoint(f.controller, (request) => {
    if ("op" in request) cleared = claimed;
    else if (!claimed) invalidated = true;
    return Promise.resolve({ protocolVersion: 1, status: "committed" });
  }, () => scope, { idleMs: 0, settlementForRecord: f.recovery.settlementForRecord, settlementForClose: f.recovery.settlementForClose });
  try {
    const restoring = f.recovery.reselect(f.expectedRootId);
    const open = await f.entered.promise;
    f.reply.resolve({ protocolVersion: 1, requestId: open.requestId, status: "ready", snapshot: f.saved, mode: "source", pinned: true });
    expect(await f.finished.promise).toBe(true);
    f.controller.activateTab(f.saved.documentId);
    await checkpointTurn();
    claimed = !invalidated;
    acknowledgement.resolve({ protocolVersion: 1, requestId: open.requestId, status: "finished" });
    await restoring;
    await checkpointTurn();
    await f.controller.closeActive();
    await checkpointTurn();
    expect(cleared).toBe(true);
  } finally { unsubscribe(); f.dispose(); }
});

test("a later close or another active tab supersedes a waiting recovered layout record", async () => {
  for (const close of [true, false]) {
    const f = closingRecoveryFixture(false);
    try {
      const { restoring, requestId } = await f.adoptBeforeConfirmation();
      f.controller.setActiveTabPinned(false);
      await checkpointTurn();
      expect(f.checkpointRequests).toEqual([]);
      if (close) await f.controller.closeActive();
      else await f.controller.select();
      await checkpointTurn();
      if (close) expect(f.checkpointRequests).toEqual([]);
      else expect(f.checkpointRequests[0]).toMatchObject({ activeIndex: 1, tabs: [{ documentId: f.saved.documentId }, { documentId: f.value.documentId }] });
      f.acknowledgement.resolve({ protocolVersion: 1, requestId, status: "finished" });
      await restoring;
      await checkpointTurn();
      expect(f.checkpointRequests).toHaveLength(1);
      if (close) expect(f.checkpointRequests[0]).toEqual({ protocolVersion: 1, op: "clear" });
    } finally { f.dispose(); }
  }
});

test("a user layout checkpoint still proceeds when the recovered grant handoff result is unknown", async () => {
  const f = closingRecoveryFixture(false);
  try {
    const { restoring, requestId } = await f.adoptBeforeConfirmation();
    f.controller.setActiveTabPinned(false);
    await checkpointTurn();
    expect(f.checkpointRequests).toEqual([]);
    f.acknowledgement.resolve({ protocolVersion: 1, requestId, status: "unknown" });
    await restoring;
    await checkpointTurn();
    expect(f.checkpointRequests).toHaveLength(1);
    expect(f.checkpointRequests[0]).toMatchObject({ activeIndex: 0, tabs: [{ documentId: f.saved.documentId, pinned: false }] });
  } finally { f.dispose(); }
});

test("late recovery acknowledgement does not delay ordinary recording and close or resurrect an old clear", async () => {
  const f = closingRecoveryFixture();
  try {
    const { restoring, requestId } = await f.closeBeforeConfirmation();
    await f.controller.select();
    await checkpointTurn();
    expect(f.checkpointRequests).toHaveLength(1);
    expect(f.checkpointRequests[0]).toMatchObject({ activeIndex: 0, tabs: [{ documentId: f.value.documentId }] });
    await f.controller.closeActive();
    await checkpointTurn();
    expect(f.checkpointRequests[1]).toEqual({ protocolVersion: 1, op: "clear" });
    f.acknowledgement.resolve({ protocolVersion: 1, requestId, status: "finished" });
    await restoring;
    await checkpointTurn();
    expect(f.checkpointRequests).toHaveLength(2);
  } finally { f.dispose(); }
});

test("unknown acknowledgement or subsequent window discard preserves a recovered checkpoint", async () => {
  for (const exit of [false, true]) {
    const f = closingRecoveryFixture();
    try {
      const { restoring, requestId } = await f.closeBeforeConfirmation();
      if (exit) {
        expect(f.controller.beginWindowDiscard()).toBe(true);
        f.controller.endDiscard();
      }
      f.acknowledgement.resolve({ protocolVersion: 1, requestId, status: exit ? "finished" : "unknown" });
      await restoring;
      await checkpointTurn();
      expect(f.checkpointRequests).toEqual([]);
    } finally { f.dispose(); }
  }
});

test("inactive controller slots release image widgets while retaining text history selection and folds", async () => {
  const { controller, transport, value: first } = setup();
  const raw = "before\n\n![a](a.png)\n\n# Heading\nbody\nend";
  first.text = raw; first.byteLength = Buffer.byteLength(raw); first.fidelity = analyzeTextFidelity(raw);
  const second = snapshot("second");
  const pool = createEditingImagePool(first.handle, () => Promise.resolve(null));
  try {
    await controller.select();
    let editor = controller.getEditor(first.documentId)!;
    controller.updateEditor(first.documentId, editor.state.update({ changes: { from: raw.length, insert: " draft" } }));
    editor = controller.getEditor(first.documentId)!;
    const summary = summarizeImages(editor.state.field(rawText));
    const oldItem = { semantic: summary.images[0], source: summary.sources[0], pool, valid: () => true };
    controller.updateEditor(first.documentId, editor.state.update({
      selection: { anchor: 1 },
      effects: [editingImagesEffect.of({ reset: true, items: [oldItem] }), foldEffect.of({ from: raw.indexOf("body"), to: editor.state.doc.length })],
      annotations: Transaction.addToHistory.of(false),
    }));
    editor = controller.getEditor(first.documentId)!;
    expect(editor.state.field(editingImageField).base.size).toBe(1);
    expect(foldedRanges(editor.state).size).toBe(1);
    const depth = undoDepth(editor.state), revision = editor.revision;
    const late = editor.state.update({ effects: editingImagesEffect.of({ reset: true, items: [oldItem] }) });
    controller.registerEditorScroll(first.documentId, () => undefined).savePosition(controller.getEditor(first.documentId)!.state, 123);
    transport.selectDocument = request => Promise.resolve(result(request, second));
    await controller.select();
    const inactive = controller.getEditor(first.documentId)!;
    expect(inactive.state.field(editingImageField).base.size).toBe(0);
    expect(inactive.state.field(editingImageField).shown.size).toBe(0);
    expect(inactive.state.field(rawText)).toBe(raw + " draft");
    expect(inactive.revision).toBe(revision);
    expect(undoDepth(inactive.state)).toBe(depth);
    expect(inactive.state.selection.main.anchor).toBe(1);
    expect(foldedRanges(inactive.state).size).toBe(1);
    expect(controller.getMode(first.documentId)).toBe("editing");
    expect(controller.getScrollPosition(first.documentId)).toBe(123);
    expect(controller.updateEditor(first.documentId, late)).toBe(false);
    controller.activateTab(first.documentId);
    const active = controller.getEditor(first.documentId)!;
    expect(active.state.field(editingImageField).base.size).toBe(0);
    expect(controller.updateEditor(first.documentId, late)).toBe(false);
    const rebuilt = { ...oldItem, valid: () => true };
    expect(controller.updateEditor(first.documentId, active.state.update({ effects: editingImagesEffect.of({ reset: true, items: [rebuilt] }) }))).toBe(true);
    expect(controller.getEditor(first.documentId)!.state.field(editingImageField).base.size).toBe(1);
    expect(controller.getEditor(second.documentId)!.state.field(editingImageField).base.size).toBe(0);
    expect(controller.runHistory("undo")).toBe(true);
    expect(controller.getEditor(first.documentId)!.state.field(rawText)).toBe(raw);
  } finally { controller.dispose(); pool.dispose(); }
});

test("split views retain only mounted image owners and never grant passive input", async () => {
  const { controller: ordinary, transport, value: first } = setup();
  const controller = createDocumentController(transport, undefined, undefined, undefined, { activeDocumentInputOnly: true });
  const second = snapshot("second");
  const id = first.documentId;
  const raw = "before\n\n![one](a.png)";
  first.text = raw; first.byteLength = Buffer.byteLength(raw); first.fidelity = analyzeTextFidelity(raw);
  const pool = createEditingImagePool(first.handle, () => Promise.resolve(null));
  const current = () => controller.getEditor(id)!.state;
  const summary = summarizeImages(raw);
  const decorate = () => controller.updateEditor(id, current().update({
    effects: editingImagesEffect.of({ reset: true, items: [
      { semantic: summary.images[0], source: summary.sources[0], pool, valid: () => true },
    ] }),
  }));
  try {
    await ordinary.select();
    expect(ordinary.registerVisibleImageView(id)).toBeUndefined();
    await controller.select();
    transport.selectDocument = request => Promise.resolve(result(request, second));
    await controller.select();
    expect(current().facet(language)).toBeNull();
    const a = controller.registerVisibleImageView(id)!;
    const b = controller.registerVisibleImageView(second.documentId)!;
    const other = controller.getEditor(second.documentId)!.state;
    expect(current().facet(language)).not.toBeNull();
    expect(a.snapshot(other)).toBeUndefined();
    const before = current();
    expect(decorate()).toBe(true);
    const visible = current();
    expect(a.snapshot(before)).toBeUndefined();
    expect(a.snapshot(visible)?.handle).toBe(first.handle);
    expect(controller.updateEditor(id, visible.update({ changes: { from: 0, insert: "x" } }))).toBe(false);
    controller.activateTab(id);
    expect(b.snapshot(other)?.handle).toBe(second.handle);
    controller.activateTab(second.documentId);
    expect(current()).toBe(visible);
    expect(current().field(editingImageField).shown.size).toBe(1);
    a.release();
    expect(a.snapshot(current())).toBeUndefined();
    expect(current().facet(language)).toBeNull();
    expect(current().field(editingImageField).base.size).toBe(0);
    expect(b.snapshot(other)?.handle).toBe(second.handle);
    const replaced = controller.registerVisibleImageView(id)!;
    expect(decorate()).toBe(true);
    const restored = controller.registerVisibleImageView(id)!;
    expect(current().field(editingImageField).base.size).toBe(0);
    replaced.release();
    expect(replaced.snapshot(current())).toBeUndefined();
    expect(restored.snapshot(current())?.handle).toBe(first.handle);
    controller.activateTab(id);
    await controller.reload();
    const reloaded = controller.registerVisibleImageView(id)!;
    expect(decorate()).toBe(true);
    restored.release();
    expect(restored.snapshot(current())).toBeUndefined();
    expect(reloaded.snapshot(current())?.handle).toBe(first.handle);
    expect(current().field(editingImageField).shown.size).toBe(1);
    reloaded.release();
    expect(current().field(editingImageField).base.size).toBe(0);
    expect(current().facet(language)).not.toBeNull();
    expect(current().field(rawText)).toBe(raw);
    expect(controller.isDirty(id)).toBe(false);
    controller.dispose();
    expect(b.snapshot(other)).toBeUndefined();
  } finally { controller.dispose(); ordinary.dispose(); pool.dispose(); }
});

test("clean primary capture follows visual order and modes without bodies, and selection stays current", async () => {
  const { controller, transport, value: a } = setup();
  const b = snapshot("B"), c = snapshot("C");
  try {
    const empty = controller.captureCleanPrimaryTabs();
    expect(empty.ok && empty.activeIndex).toBe(null);
    await controller.select();
    for (const tab of [b, c]) {
      transport.selectDocument = request => Promise.resolve(result(request, tab));
      await controller.select();
    }
    controller.activateTab(b.documentId);
    controller.setActiveTabPinned(true);
    controller.toggleSourceMode();
    controller.moveTab(c.documentId, a.documentId, "before");
    const capture = controller.captureCleanPrimaryTabs();
    if (!capture.ok) throw Error(capture.reason);
    expect(capture.tabs).toEqual([b, c, a].map(tab => ({
      handle: tab.handle, documentId: tab.documentId, revision: tab.revision,
      hash: tab.hash, pinned: tab === b, mode: tab === b ? "source" : "editing",
    })));
    expect(capture.activeIndex).toBe(0);
    const editor = controller.getEditor(b.documentId)!;
    controller.updateEditor(b.documentId, editor.state.update({ selection: { anchor: 1 } }));
    expect(capture.current()).toBe(true);
    controller.activateTab(a.documentId);
    controller.activateTab(b.documentId);
    expect(capture.current()).toBe(false);
    const beforeEdit = controller.captureCleanPrimaryTabs();
    if (!beforeEdit.ok) throw Error(beforeEdit.reason);
    const current = controller.getEditor(b.documentId)!;
    controller.updateEditor(b.documentId, current.state.update({ changes: { from: 0, insert: "draft" } }));
    expect(controller.captureCleanPrimaryTabs().ok).toBe(false);
    expect(controller.runHistory("undo")).toBe(true);
    expect(controller.captureCleanPrimaryTabs().ok).toBe(true);
    expect(beforeEdit.current()).toBe(false);
    const beforeClose = controller.captureCleanPrimaryTabs();
    await controller.closeTab(b.documentId);
    expect(beforeClose.ok && beforeClose.current()).toBe(false);
  } finally { controller.dispose(); }
});

test("clean primary capture rejects transient and isolated states while allowing clean filesystem readonly", async () => {
  const { controller, value } = setup();
  value.writeCapability = { writable: false, reason: "readonly" };
  try {
    const loading = controller.select();
    expect(controller.captureCleanPrimaryTabs().ok).toBe(false);
    await loading;
    expect(controller.captureCleanPrimaryTabs().ok).toBe(true);
    const capture = controller.captureCleanPrimaryTabs();
    const restore = controller.registerEditorInteraction(controller.getSnapshot().snapshot!.documentId, () => false).release;
    expect(capture.ok && capture.current()).toBe(false);
    expect(controller.captureCleanPrimaryTabs().ok).toBe(false);
    restore();
    expect(capture.ok && capture.current()).toBe(false);
    controller.beginDiscard();
    expect(controller.captureCleanPrimaryTabs().ok).toBe(false);
    controller.endDiscard();
    controller.setEditorInputBlocked(true);
    expect(controller.captureCleanPrimaryTabs().ok).toBe(false);
    controller.setEditorInputBlocked(false);
    controller.toggleReadingMode();
    expect(controller.captureCleanPrimaryTabs().ok).toBe(false);
    controller.toggleReadingMode();
    const beforeFault = controller.captureCleanPrimaryTabs();
    expect(beforeFault.ok).toBe(true);
    const fault = controller.getEditorFault(value.documentId)!;
    reportEditorFault(fault, "presentation");
    expect(beforeFault.ok && beforeFault.current()).toBe(false);
    controller.enterSafeSource(value.documentId, fault);
    expect(controller.captureCleanPrimaryTabs().ok).toBe(false);
  } finally { controller.dispose(); }
});

test("clean primary capture refuses stale baselines and whole over-capacity groups", async () => {
  const { controller, transport } = setup();
  try {
    await controller.select();
    const before = controller.captureCleanPrimaryTabs();
    transport.readDocument = request => Promise.resolve({ ...request, ok: false, error: "FILE_CHANGED" });
    await controller.reload();
    expect(controller.captureCleanPrimaryTabs().ok).toBe(false);
    expect(before.ok && before.current()).toBe(false);
  } finally { controller.dispose(); }
  const many = setup();
  try {
    for (let index = 0; index < CLEAN_PRIMARY_TAB_CAPTURE_LIMIT; index++) {
      const tab = snapshot("x");
      many.transport.selectDocument = request => Promise.resolve(result(request, tab));
      await many.controller.select();
    }
    const exact = many.controller.captureCleanPrimaryTabs();
    expect(exact.ok && exact.tabs.length).toBe(CLEAN_PRIMARY_TAB_CAPTURE_LIMIT);
    const extra = snapshot("y");
    many.transport.selectDocument = request => Promise.resolve(result(request, extra));
    await many.controller.select();
    expect(many.controller.captureCleanPrimaryTabs()).toEqual({ ok: false, reason: "limit" });
    expect(exact.ok && exact.current()).toBe(false);
  } finally { many.controller.dispose(); }
});

test("clean primary capture requires settled usable capability while retaining confirmed readonly", async () => {
  for (const reason of ["invalid", "unavailable"] as const) {
    const { controller, value } = setup();
    value.writeCapability = { writable: false, reason };
    try {
      await controller.select();
      expect(controller.captureCleanPrimaryTabs()).toEqual({ ok: false, reason: "unavailable" });
    } finally { controller.dispose(); }
  }
  const { controller, transport } = setup();
  try {
    await controller.select();
    const pending = deferred<unknown>();
    let request: DocumentRequest & { handle: string };
    transport.checkDocumentWriteCapability = input => { request = input; return pending.promise; };
    const before = controller.captureCleanPrimaryTabs();
    const refresh = controller.refreshWriteCapability();
    expect(controller.captureCleanPrimaryTabs().ok).toBe(false);
    expect(before.ok && before.current()).toBe(false);
    pending.resolve({ ...request!, capability: { writable: false, reason: "readonly" } });
    await refresh;
    expect(controller.captureCleanPrimaryTabs().ok).toBe(true);
    expect(before.ok && before.current()).toBe(false);
    const unchanged = controller.captureCleanPrimaryTabs();
    transport.checkDocumentWriteCapability = input => Promise.resolve({ ...input, capability: { writable: false, reason: "readonly" } });
    await controller.refreshWriteCapability();
    expect(unchanged.ok && unchanged.current()).toBe(false);
    const readonly = controller.captureCleanPrimaryTabs();
    transport.checkDocumentWriteCapability = input => Promise.resolve({ ...input, capability: { writable: false, reason: "invalid" } });
    await controller.refreshWriteCapability();
    expect(readonly.ok && readonly.current()).toBe(false);
    expect(controller.captureCleanPrimaryTabs().ok).toBe(false);
  } finally { controller.dispose(); }
});

test("independent reading captures exact clean authority and current editing or source buffer bytes", async () => {
  for (const mode of ["editing", "source"] as const) {
    const { controller, transport, value } = setup();
    const original = "\uFEFF# 已保存\r\n第二行\r末行";
    value.text = original;
    value.byteLength = Buffer.byteLength(original);
    value.fidelity = analyzeTextFidelity(original);
    let saves = 0;
    transport.saveDocument = () => { saves++; return Promise.reject(Error("unexpected save")); };
    await controller.select();
    const clean = controller.captureIndependentReadingSnapshot();
    expect(clean?.kind).toBe("saved");
    const savedSource = {
      handle: value.handle, documentId: value.documentId,
      expectedRevision: value.revision, expectedHash: value.hash,
    };
    expect(clean?.request).toEqual(savedSource);
    expect(clean?.request).toEqual(controller.captureReadingSnapshotSource() ?? undefined);
    if (mode === "source") expect(controller.toggleSourceMode()).toBe(true);
    const editor = controller.getEditor(value.documentId)!;
    const appended = " 中文📖 <script>样本</script>";
    const edit = editor.state.update({
      changes: { from: editor.state.doc.length, insert: appended },
      selection: { anchor: 2 },
    });
    expect(controller.updateEditor(value.documentId, edit)).toBe(true);
    const active = controller.getEditor(value.documentId);
    const before = controller.getSnapshot();
    const history = undoDepth(active!.state);
    expect(controller.getIndependentReadingSnapshotKind()).toBe("buffer");
    const capture = controller.captureIndependentReadingSnapshot();
    expect(capture?.kind).toBe("buffer");
    expect(capture?.request).toEqual({
      kind: "buffer", data: Buffer.from(original + appended).toString("base64"),
    });
    expect(capture?.origin.bufferRevision).toBe(active!.revision);
    expect(controller.captureReadingSnapshotSource()).toBeNull();
    expect(controller.getSnapshot()).toBe(before);
    expect(controller.getEditor(value.documentId)).toBe(active);
    expect(undoDepth(active!.state)).toBe(history);
    expect(controller.getMode(value.documentId)).toBe(mode);
    expect(controller.isDirty(value.documentId)).toBe(true);
    expect(saves).toBe(0);
    const image = "\n![图](local.png)";
    expect(controller.updateEditor(value.documentId, active!.state.update({
      changes: { from: active!.state.doc.length, insert: image },
    }))).toBe(true);
    expect(controller.captureIndependentReadingSnapshot()?.request).toEqual({
      kind: "buffer", data: Buffer.from(original + appended + "\r" + image).toString("base64"),
      source: savedSource,
    });
    controller.dispose();
  }
});

test("independent dirty snapshot respects input and lifecycle gates and rejects invalid Unicode", async () => {
  const { controller, value } = setup();
  expect(controller.captureIndependentReadingSnapshot()).toBeUndefined();
  await controller.select();
  const first = controller.getEditor(value.documentId)!.state;
  expect(controller.updateEditor(value.documentId, first.update({ changes: { from: first.doc.length, insert: "未保存" } }))).toBe(true);
  const releaseInteraction = controller.registerEditorInteraction(controller.getSnapshot().snapshot!.documentId, () => false).release;
  expect(controller.getIndependentReadingSnapshotKind()).toBeUndefined();
  expect(controller.captureIndependentReadingSnapshot()).toBeUndefined();
  releaseInteraction();
  controller.setEditorInputBlocked(true);
  expect(controller.captureIndependentReadingSnapshot()).toBeUndefined();
  controller.setEditorInputBlocked(false);
  expect(controller.beginDiscard()).toBe(true);
  expect(controller.captureIndependentReadingSnapshot()).toBeUndefined();
  controller.endDiscard();
  expect(controller.toggleReadingMode()).toBe(true);
  expect(controller.captureIndependentReadingSnapshot()).toBeUndefined();
  expect(controller.toggleReadingMode()).toBe(true);
  const dirty = controller.getEditor(value.documentId)!.state;
  expect(controller.updateEditor(value.documentId, dirty.update({ changes: { from: dirty.doc.length, insert: "\uD800" } }))).toBe(true);
  expect(controller.captureIndependentReadingSnapshot()).toMatchObject({ kind: "buffer", request: undefined });
  expect(controller.isDirty(value.documentId)).toBe(true);
  reportEditorFault(controller.getEditorFault(value.documentId)!, "presentation");
  expect(controller.captureIndependentReadingSnapshot()).toBeUndefined();
  controller.dispose();
});

test("independent buffer encodes the exact one MiB raw boundary without changing the editor", async () => {
  const { controller, value } = setup();
  await controller.select();
  const editor = controller.getEditor(value.documentId)!;
  const appended = "x".repeat(READER_SNAPSHOT_MAX_BYTES - value.byteLength);
  const changed = editor.state.update({ changes: { from: editor.state.doc.length, insert: appended } });
  expect(controller.updateEditor(value.documentId, changed)).toBe(true);
  const before = controller.getEditor(value.documentId);
  const capture = controller.captureIndependentReadingSnapshot();
  expect(capture?.request).toEqual({ kind: "buffer", data: Buffer.from(value.text + appended).toString("base64") });
  expect(controller.getEditor(value.documentId)).toBe(before);
  controller.dispose();
});

test("group sorting preserves active editor/MRU and reconciles open, refresh, close and replacement", async () => {
  const { controller, transport, value: a } = setup(() => Promise.resolve(true));
  const b = snapshot("B"), c = snapshot("C"), d = snapshot("D"), e = snapshot("E");
  await controller.select();
  const open = async (tab: DocumentSnapshot) => {
    transport.selectDocument = request => Promise.resolve(result(request, tab));
    await controller.select();
  };
  for (const tab of [b, c, d]) await open(tab);
  for (const tab of [b, c]) { controller.activateTab(tab.documentId); controller.setActiveTabPinned(true); }
  controller.activateTab(d.documentId);
  const editor = controller.getEditor(d.documentId)!;
  controller.updateEditor(d.documentId, editor.state.update({ changes: { from: 0, insert: "draft" }, selection: { anchor: 2 } }));
  const edited = controller.getEditor(d.documentId);
  const state = controller.getSnapshot();
  let activations = 0;
  const unsubscribe = controller.subscribeActivation(() => { activations++; });
  const ids = () => controller.getVisualTabs().map(tab => tab.documentId);
  expect(controller.moveActiveTab(-1)).toBe(true);
  expect(ids()).toEqual([b, c, d, a].map(tab => tab.documentId));
  expect(controller.moveActiveTab(-1)).toBe(false);
  expect(controller.moveTab(d.documentId, b.documentId, "before")).toBe(false);
  expect(controller.moveTab(c.documentId, b.documentId, "before")).toBe(true);
  expect(controller.moveTab(c.documentId, b.documentId, "before")).toBe(false);
  expect(controller.getSnapshot().snapshot).toBe(state.snapshot);
  expect(controller.getSnapshot().tabs).toBe(state.tabs);
  expect(controller.getSnapshot().entries).toBe(state.entries);
  expect(controller.getEditor(d.documentId)).toBe(edited);
  expect(activations).toBe(0);
  expect(controller.cycleRecentTabs()).toBe(true);
  expect(controller.getRecentTabCandidate()).toBe(c.documentId);
  expect(controller.moveActiveTab(1)).toBe(false);
  controller.cancelRecentTabSwitch();
  controller.registerEditorInteraction(controller.getSnapshot().snapshot!.documentId, () => false);
  expect(controller.moveTab(b.documentId, c.documentId, "before")).toBe(false);
  controller.registerEditorInteraction(controller.getSnapshot().snapshot!.documentId, () => true);
  unsubscribe();
  await open(e);
  expect(ids()).toEqual([c, b, d, a, e].map(tab => tab.documentId));
  await open({ ...a, handle: crypto.randomUUID() });
  expect(ids()).toEqual([c, b, d, a, e].map(tab => tab.documentId));
  controller.activateTab(b.documentId);
  controller.setActiveTabPinned(false);
  expect(ids()).toEqual([c, d, b, a, e].map(tab => tab.documentId));
  controller.activateTab(d.documentId);
  await controller.closeActive();
  expect(controller.getSnapshot().snapshot?.documentId).toBe(b.documentId);
  expect(ids()).toEqual([c, b, a, e].map(tab => tab.documentId));
  const replacement = { ...snapshot("replacement"), locationId: a.documentId };
  await open(replacement);
  expect(ids()).toEqual([c, b, e, replacement].map(tab => tab.documentId));
  expect(controller.moveTab(a.documentId, e.documentId, "before")).toBe(false);
  controller.dispose();
});

test("cross-group drop publishes only final pin/order and preserves editor, activation and MRU", async () => {
  const { controller, transport, value: a } = setup(() => Promise.resolve(true));
  const b = snapshot("B"), c = snapshot("C"), d = snapshot("D");
  await controller.select();
  for (const tab of [b, c, d]) {
    transport.selectDocument = request => Promise.resolve(result(request, tab));
    await controller.select();
  }
  controller.activateTab(a.documentId); controller.setActiveTabPinned(true);
  controller.activateTab(d.documentId);
  const editor = controller.getEditor(d.documentId)!;
  controller.updateEditor(d.documentId, editor.state.update({ changes: { from: 0, insert: "草稿" }, selection: { anchor: 1 } }));
  const original = controller.getSnapshot(), edited = controller.getEditor(d.documentId);
  const events: { ids: string[]; pinned: boolean }[] = [];
  let activations = 0;
  const stop = controller.subscribe(() => { events.push({ ids: controller.getVisualTabs().map(tab => tab.documentId), pinned: controller.isTabPinned(c.documentId) }); });
  const stopActivation = controller.subscribeActivation(() => { activations++; });
  expect(controller.dropTab(c.documentId, a.documentId, "before")).toBe(true);
  expect(events).toEqual([{ ids: [c, a, b, d].map(tab => tab.documentId), pinned: true }]);
  expect(controller.getSnapshot().snapshot).toBe(original.snapshot);
  expect(controller.getSnapshot().tabs).toBe(original.tabs);
  expect(controller.getEditor(d.documentId)).toBe(edited); expect(activations).toBe(0);
  expect(controller.cycleRecentTabs()).toBe(true); expect(controller.getRecentTabCandidate()).toBe(a.documentId);
  expect(controller.dropTab(c.documentId, b.documentId, "after")).toBe(false);
  controller.cancelRecentTabSwitch();
  expect(controller.dropTab(c.documentId, b.documentId, "after")).toBe(true);
  expect(events[events.length - 1]).toEqual({ ids: [a, b, c, d].map(tab => tab.documentId), pinned: false });
  expect(events).toHaveLength(2);
  expect(controller.dropTab(c.documentId, c.documentId, "before")).toBe(false);
  controller.registerEditorInteraction(controller.getSnapshot().snapshot!.documentId, () => false);
  expect(controller.dropTab(b.documentId, a.documentId, "after")).toBe(false);
  controller.registerEditorInteraction(controller.getSnapshot().snapshot!.documentId, () => true);
  controller.activateTab(b.documentId); await controller.closeActive();
  expect(controller.getSnapshot().snapshot?.documentId).toBe(c.documentId);
  expect(controller.dropTab(c.documentId, b.documentId, "after")).toBe(false);
  const e = snapshot("E"); transport.selectDocument = request => Promise.resolve(result(request, e)); await controller.select();
  expect(controller.getVisualTabs().map(tab => tab.documentId)).toEqual([a, c, d, e].map(tab => tab.documentId));
  stop(); stopActivation(); controller.dispose();
});

test("two-tab cross-group sequence handles both empty groups and last-member migration", async () => {
  const { controller, transport, value: a } = setup(); const b = snapshot("B");
  await controller.select(); transport.selectDocument = request => Promise.resolve(result(request, b)); await controller.select();
  controller.activateTab(a.documentId); controller.setActiveTabPinned(true);
  const active = controller.getSnapshot().snapshot;
  expect(controller.dropTab(b.documentId, a.documentId, "before")).toBe(true);
  expect(controller.canDropTabToEmptyGroup(a.documentId, false)).toBe(true);
  expect(controller.dropTabToEmptyGroup(a.documentId, false)).toBe(true);
  expect(controller.dropTab(b.documentId, a.documentId, "after")).toBe(true);
  expect(controller.canDropTabToEmptyGroup(b.documentId, true)).toBe(true);
  expect(controller.dropTabToEmptyGroup(b.documentId, true)).toBe(true);
  expect(controller.getVisualTabs().map(tab => tab.documentId)).toEqual([b.documentId, a.documentId]);
  expect(controller.isTabPinned(a.documentId)).toBe(false); expect(controller.isTabPinned(b.documentId)).toBe(true);
  expect(controller.getSnapshot().snapshot).toBe(active);
  expect(controller.dropTabToEmptyGroup(a.documentId, true)).toBe(false);
  expect(controller.dropTabToEmptyGroup("missing", false)).toBe(false);
  // Existing keyboard composition can attain the same placement without crossing in the group-move command.
  controller.activateTab(a.documentId); expect(controller.setActiveTabPinned(true)).toBe(true);
  expect(controller.moveActiveTab(-1)).toBe(true);
  expect(controller.getVisualTabs().map(tab => tab.documentId)).toEqual([a.documentId, b.documentId]);
  controller.dispose();
});

test("pinned tabs keep original order and editor state, and explicit close follows the visual order", async () => {
  let discard = false;
  const { controller, transport, value: first, released } = setup(() =>
    Promise.resolve(discard)
  );
  const second = snapshot("B");
  const third = snapshot("C");
  const fourth = snapshot("D");
  await controller.select();
  for (const tab of [second, third, fourth]) {
    transport.selectDocument = request => Promise.resolve(result(request, tab));
    await controller.select();
  }
  controller.activateTab(third.documentId);
  expect(controller.toggleSourceMode()).toBe(true);
  const editor = controller.getEditor(third.documentId)!;
  expect(controller.updateEditor(third.documentId, editor.state.update({
    changes: { from: 0, insert: "未保存" },
    selection: { anchor: 2 },
  }))).toBe(true);
  const edited = controller.getEditor(third.documentId);
  const original = controller.getSnapshot();
  const activation = controller.getContentSearchActivation();
  let activations = 0;
  const stopActivation = controller.subscribeActivation(() => { activations++; });
  expect(controller.canSetActiveTabPinned(true)).toBe(true);
  expect(controller.setActiveTabPinned(true)).toBe(true);
  expect(controller.setActiveTabPinned(true)).toBe(false);
  expect(controller.getSnapshot()).not.toBe(original);
  expect(controller.getSnapshot().tabs).toBe(original.tabs);
  expect(controller.getSnapshot().entries).toBe(original.entries);
  expect(controller.getSnapshot().snapshot).toBe(original.snapshot);
  expect(controller.getEditor(third.documentId)).toBe(edited);
  expect(controller.getContentSearchActivation()).toBe(activation);
  expect(controller.isDirty(third.documentId)).toBe(true);
  expect(activations).toBe(0);
  stopActivation();

  controller.activateTab(second.documentId);
  expect(controller.setActiveTabPinned(true)).toBe(true);
  expect(controller.getVisualTabs().map(tab => tab.documentId)).toEqual(
    [second, third, first, fourth].map(tab => tab.documentId)
  );
  controller.activateTab(third.documentId);
  await controller.closeActive();
  expect(controller.getSnapshot().snapshot?.documentId).toBe(third.documentId);
  expect(controller.isTabPinned(third.documentId)).toBe(true);
  expect(controller.isDirty(third.documentId)).toBe(true);
  discard = true;
  await controller.closeActive();
  expect(controller.getSnapshot().snapshot?.documentId).toBe(first.documentId);
  expect(controller.isTabPinned(third.documentId)).toBe(false);
  expect(controller.getSnapshot().tabs.map(tab => tab.documentId)).toEqual(
    [first, second, fourth].map(tab => tab.documentId)
  );
  expect(released).toEqual([]);

  transport.readDocument = request => Promise.resolve(result(request, third));
  await controller.activate(controller.getSnapshot().entries.find(entry => entry.documentId === third.documentId)!);
  expect(controller.getSnapshot().snapshot?.documentId).toBe(third.documentId);
  expect(controller.isTabPinned(third.documentId)).toBe(false);
  controller.activateTab(second.documentId);
  expect(controller.setActiveTabPinned(false)).toBe(true);
  expect(controller.getVisualTabs()).toBe(controller.getSnapshot().tabs);
  controller.dispose();
});

test("pin gates respect busy, frozen and composing state, and replaced tabs lose their pin", async () => {
  const { controller, transport, value } = setup(() => Promise.resolve(true));
  value.locationId = crypto.randomUUID();
  expect(controller.setActiveTabPinned(true)).toBe(false);
  await controller.select();
  controller.setEditorInputBlocked(true);
  expect(controller.setActiveTabPinned(true)).toBe(false);
  controller.setEditorInputBlocked(false);
  const restoreInteraction = controller.registerEditorInteraction(controller.getSnapshot().snapshot!.documentId, () => false).release;
  expect(controller.setActiveTabPinned(true)).toBe(false);
  restoreInteraction();
  expect(controller.beginDiscard()).toBe(true);
  expect(controller.setActiveTabPinned(true)).toBe(false);
  controller.endDiscard();
  expect(controller.setActiveTabPinned(true)).toBe(true);
  const replacement = { ...snapshot("replacement"), locationId: value.locationId };
  const receipt = deferred<DocumentResponse>();
  let selectionRequest: DocumentRequest | undefined;
  transport.selectDocument = request => {
    selectionRequest = request;
    return receipt.promise;
  };
  const selection = controller.select();
  expect(controller.getSnapshot().busy).toBe(true);
  expect(controller.setActiveTabPinned(false)).toBe(false);
  receipt.resolve(result(selectionRequest!, replacement));
  await selection;
  expect(controller.getSnapshot().snapshot?.documentId).toBe(replacement.documentId);
  expect(controller.isTabPinned(value.documentId)).toBe(false);
  expect(controller.isTabPinned(replacement.documentId)).toBe(false);
  controller.dispose();
});

test("recent tab preview freezes MRU, wraps through the origin, and activates only on finish", async () => {
  const { controller, transport, value: first } = setup();
  const second = snapshot("B");
  const third = snapshot("C");
  expect(controller.canCycleRecentTabs()).toBe(false);
  await controller.select();
  expect(controller.cycleRecentTabs()).toBe(false);
  for (const tab of [second, third]) {
    transport.selectDocument = request => Promise.resolve(result(request, tab));
    await controller.select();
  }
  expect(controller.setActiveTabPinned(true)).toBe(true);
  controller.activateTab(first.documentId);
  expect(controller.toggleSourceMode()).toBe(true);
  const original = controller.getSnapshot();
  const editor = controller.getEditor(first.documentId);
  const activation = controller.getContentSearchActivation();
  const candidates: (string | null)[] = [];
  const recorded: string[] = [];
  const stopCandidates = controller.subscribeRecentTabCandidate(() => candidates.push(controller.getRecentTabCandidate()));
  const stopActivation = controller.subscribeActivation(item => recorded.push(item.documentId));
  for (const expected of [third, second, first]) {
    expect(controller.cycleRecentTabs()).toBe(true);
    expect(controller.getRecentTabCandidate()).toBe(expected.documentId);
    expect(controller.getSnapshot()).toBe(original);
    expect(controller.getEditor(first.documentId)).toBe(editor);
  }
  expect(controller.getContentSearchActivation()).toBe(activation);
  expect(controller.finishRecentTabSwitch()).toBe(false);
  expect(recorded).toEqual([]);
  for (const expected of [third, first]) {
    expect(controller.cycleRecentTabs()).toBe(true);
    expect(controller.getRecentTabCandidate()).toBe(expected.documentId);
    expect(controller.finishRecentTabSwitch()).toBe(true);
    expect(controller.getSnapshot().snapshot?.documentId).toBe(expected.documentId);
  }
  expect(candidates).toEqual([third.documentId, second.documentId, first.documentId, null, third.documentId, null, first.documentId, null]);
  expect(recorded).toEqual([third.documentId, first.documentId]);
  expect(controller.getSnapshot().tabs).toBe(original.tabs);
  expect(controller.getVisualTabs().map(tab => tab.documentId)).toEqual([third.documentId, first.documentId, second.documentId]);
  stopActivation();
  stopCandidates();
  controller.dispose();
});

test("recent tab completion settles before a candidate subscriber can start another cycle", async () => {
  const { controller, transport, value: first } = setup();
  const second = snapshot("B");
  await controller.select();
  transport.selectDocument = request => Promise.resolve(result(request, second));
  await controller.select();
  expect(controller.cycleRecentTabs()).toBe(true);
  expect(controller.getRecentTabCandidate()).toBe(first.documentId);
  let activeAtClear: string | undefined;
  const stop = controller.subscribeRecentTabCandidate(() => {
    if (controller.getRecentTabCandidate() !== null) return;
    activeAtClear = controller.getSnapshot().snapshot?.documentId;
    controller.cycleRecentTabs();
  });
  expect(controller.finishRecentTabSwitch()).toBe(true);
  expect(activeAtClear).toBe(first.documentId);
  expect(controller.getRecentTabCandidate()).toBe(second.documentId);
  stop();
  controller.dispose();
});

test("recent tab candidate cancels on lifecycle changes and automatic close fallback becomes most recent", async () => {
  const { controller, transport, value: first } = setup();
  const second = snapshot("B");
  const third = snapshot("C");
  const fourth = snapshot("D");
  await controller.select();
  for (const tab of [second, third, fourth]) {
    transport.selectDocument = request => Promise.resolve(result(request, tab));
    await controller.select();
  }
  controller.activateTab(second.documentId);
  controller.activateTab(first.documentId);
  expect(controller.cycleRecentTabs()).toBe(true);
  expect(controller.getRecentTabCandidate()).toBe(second.documentId);
  await controller.closeTab(second.documentId);
  expect(controller.getRecentTabCandidate()).toBeNull();
  expect(controller.finishRecentTabSwitch()).toBe(false);
  expect(controller.cycleRecentTabs()).toBe(true);
  expect(controller.getRecentTabCandidate()).toBe(fourth.documentId);
  controller.cancelRecentTabSwitch();
  expect(controller.finishRecentTabSwitch()).toBe(false);
  expect(controller.cycleRecentTabs()).toBe(true);
  controller.activateTab(third.documentId);
  expect(controller.getRecentTabCandidate()).toBeNull();
  expect(controller.cycleRecentTabs()).toBe(true);
  controller.setEditorInputBlocked(true);
  expect(controller.getRecentTabCandidate()).toBeNull();
  expect(controller.cycleRecentTabs()).toBe(false);
  controller.setEditorInputBlocked(false);
  expect(controller.cycleRecentTabs()).toBe(true);
  expect(controller.beginDiscard()).toBe(true);
  expect(controller.getRecentTabCandidate()).toBeNull();
  expect(controller.finishRecentTabSwitch()).toBe(false);
  controller.endDiscard();

  expect(controller.cycleRecentTabs()).toBe(true);
  const receipt = deferred<DocumentResponse>();
  let readRequest: DocumentRequest | undefined;
  transport.readDocument = request => {
    readRequest = request;
    return receipt.promise;
  };
  const reload = controller.reload();
  expect(controller.getRecentTabCandidate()).toBeNull();
  expect(controller.cycleRecentTabs()).toBe(false);
  receipt.resolve(result(readRequest!, third));
  await reload;

  transport.readDocument = request => Promise.resolve(result(request, second));
  await controller.activate(controller.getSnapshot().entries.find(entry => entry.documentId === second.documentId)!);
  controller.activateTab(first.documentId);
  controller.activateTab(third.documentId);
  await controller.closeActive();
  expect(controller.getSnapshot().snapshot?.documentId).toBe(fourth.documentId);
  controller.activateTab(first.documentId);
  expect(controller.cycleRecentTabs()).toBe(true);
  expect(controller.getRecentTabCandidate()).toBe(fourth.documentId);
  const releaseInteraction = controller.registerEditorInteraction(controller.getSnapshot().snapshot!.documentId, () => false).release;
  expect(controller.getRecentTabCandidate()).toBeNull();
  expect(controller.finishRecentTabSwitch()).toBe(false);
  releaseInteraction();
  expect(controller.cycleRecentTabs()).toBe(true);
  controller.dispose();
  expect(controller.getRecentTabCandidate()).toBeNull();
});

test("heading fold survives actual controller tab suspension and mode switch without dirtying readonly", async () => {
  const { controller, transport, value } = setup();
  value.text = "# A\nbody\n# B\nlast";
  value.byteLength = new TextEncoder().encode(value.text).length;
  value.fidelity = analyzeTextFidelity(value.text);
  value.writeCapability = { writable: false, reason: "readonly" };
  await controller.select();
  let editor = controller.getEditor(value.documentId)!;
  const task = headingStructureSteps(editor.state);
  let next = task.next();
  while (!next.done) next = task.next();
  expect(
    controller.updateEditor(
      value.documentId,
      editor.state.update({ effects: headingStructureReady.of(next.value) })
    )
  ).toBe(true);
  editor = controller.getEditor(value.documentId)!;
  expect(
    controller.updateEditor(
      value.documentId,
      headingToggleTransaction(editor.state, next.value.sections[0])!
    )
  ).toBe(true);
  const revision = controller.getEditor(value.documentId)!.revision;
  const second = snapshot("# second\nother");
  transport.selectDocument = (request) =>
    Promise.resolve(result(request, second));
  await controller.select();
  controller.activateTab(value.documentId);
  editor = controller.getEditor(value.documentId)!;
  expect(foldedRanges(editor.state).size).toBe(1);
  expect(controller.toggleSourceMode()).toBe(true);
  expect(foldedRanges(controller.getEditor(value.documentId)!.state).size).toBe(
    1
  );
  expect(controller.isDirty(value.documentId)).toBe(false);
  expect(controller.getEditor(value.documentId)!.revision).toBe(revision);
  expect(controller.getEditor(value.documentId)!.state.field(rawText)).toBe(
    value.text
  );
  const fault = controller.getEditorFault(value.documentId)!;
  reportEditorFault(fault, "presentation");
  expect(controller.enterSafeSource(value.documentId, fault)).toBe(true);
  expect(foldedRanges(controller.getEditor(value.documentId)!.state).size).toBe(
    0
  );
  controller.dispose();
});

for (const title of ["# A\n", "first title line\nsecond title line\n===\n"])
  test(`existing long tail fold can unfold after partial controller restore: ${JSON.stringify(title)}`, async () => {
    const { controller, transport, value } = setup();
    value.text = title + "paragraph text\n\n".repeat(3000);
    value.byteLength = new TextEncoder().encode(value.text).length;
    value.fidelity = analyzeTextFidelity(value.text);
    await controller.select();
    let editor = controller.getEditor(value.documentId)!;
    // Test-only simulate an already fully parsed state, never a production force.
    expect(
      ensureSyntaxTree(editor.state, editor.state.doc.length, 1000)
    ).not.toBeNull();
    // Publish the test-only advanced parse context into the actual editor state.
    controller.updateEditor(value.documentId, editor.state.update({}));
    editor = controller.getEditor(value.documentId)!;
    const task = headingStructureSteps(editor.state);
    let next = task.next();
    while (!next.done) next = task.next();
    expect(next.value.sections).toHaveLength(1);
    controller.updateEditor(
      value.documentId,
      editor.state.update({ effects: headingStructureReady.of(next.value) })
    );
    editor = controller.getEditor(value.documentId)!;
    controller.updateEditor(
      value.documentId,
      headingToggleTransaction(editor.state, next.value.sections[0])!
    );
    const stamp = {
      doc: editor.state.doc,
      from: next.value.sections[0].from,
      to: next.value.sections[0].to,
    };
    const second = snapshot("other");
    transport.selectDocument = (request) =>
      Promise.resolve(result(request, second));
    await controller.select();
    controller.activateTab(value.documentId);
    editor = controller.getEditor(value.documentId)!;
    expect(syntaxTreeAvailable(editor.state, editor.state.doc.length)).toBe(
      false
    );
    expect(foldedRanges(editor.state).size).toBe(1);
    const target = currentFoldTarget(editor.state, stamp);
    expect(target).toBeDefined();
    expect(editor.state.selection.main.head).toBe(0);
    expect(currentFoldAtSelection(editor.state)).toEqual(target);
    if (title.startsWith("first")) {
      controller.updateEditor(
        value.documentId,
        editor.state.update({ selection: { anchor: 20 } })
      );
      editor = controller.getEditor(value.documentId)!;
      expect(currentFoldAtSelection(editor.state)).toEqual(target);
    }
    expect(
      controller.updateEditor(
        value.documentId,
        editor.state.update({ effects: unfoldEffect.of(target!) })
      )
    ).toBe(true);
    expect(
      foldedRanges(controller.getEditor(value.documentId)!.state).size
    ).toBe(0);
    expect(controller.isDirty(value.documentId)).toBe(false);
    controller.dispose();
  });

test("typed code and heading survive actual readonly controller tabs, partial return and source presentation", async () => {
  const { controller, transport, value } = setup();
  value.text = "# A\n```ts\n" + "code line\n".repeat(3000) + "```\n# B\nend";
  value.byteLength = new TextEncoder().encode(value.text).length;
  value.fidelity = analyzeTextFidelity(value.text);
  value.writeCapability = { writable: false, reason: "readonly" };
  await controller.select();
  let editor = controller.getEditor(value.documentId)!;
  expect(
    ensureSyntaxTree(editor.state, editor.state.doc.length, 1000)
  ).not.toBeNull();
  controller.updateEditor(value.documentId, editor.state.update({}));
  editor = controller.getEditor(value.documentId)!;
  const task = headingStructureSteps(editor.state);
  let next = task.next();
  while (!next.done) next = task.next();
  expect(next.value.code).toHaveLength(1);
  controller.updateEditor(
    value.documentId,
    editor.state.update({ effects: headingStructureReady.of(next.value) })
  );
  editor = controller.getEditor(value.documentId)!;
  controller.updateEditor(
    value.documentId,
    codeToggleTransaction(editor.state, next.value.code[0])!
  );
  editor = controller.getEditor(value.documentId)!;
  controller.updateEditor(
    value.documentId,
    headingToggleTransaction(editor.state, next.value.sections[0])!
  );
  editor = controller.getEditor(value.documentId)!;
  const before = editor.revision,
    history = undoDepth(editor.state);
  const code = next.value.code[0],
    stamp = {
      doc: editor.state.doc,
      kind: "fencedCode" as const,
      from: code.from,
      to: code.to,
    };
  const second = snapshot("other");
  transport.selectDocument = (request) =>
    Promise.resolve(result(request, second));
  await controller.select();
  controller.activateTab(value.documentId);
  editor = controller.getEditor(value.documentId)!;
  expect(syntaxTreeAvailable(editor.state, editor.state.doc.length)).toBe(
    false
  );
  expect(foldedRanges(editor.state).size).toBe(2);
  expect(editor.state.field(editorFoldEntries).size).toBe(2);
  expect(currentTypedFold(editor.state, stamp)).toBeDefined();
  expect(controller.toggleSourceMode()).toBe(true);
  editor = controller.getEditor(value.documentId)!;
  controller.updateEditor(
    value.documentId,
    headingToggleTransaction(editor.state, next.value.sections[0])!
  );
  editor = controller.getEditor(value.documentId)!;
  expect(foldedRanges(editor.state).size).toBe(1);
  controller.updateEditor(
    value.documentId,
    codeToggleTransaction(editor.state, code)!
  );
  editor = controller.getEditor(value.documentId)!;
  expect(foldedRanges(editor.state).size).toBe(0);
  expect(editor.state.field(editorFoldEntries).size).toBe(0);
  expect(editor.revision).toBe(before);
  expect(undoDepth(editor.state)).toBe(history);
  expect(editor.state.field(rawText)).toBe(value.text);
  expect(controller.isDirty(value.documentId)).toBe(false);
  controller.dispose();
});

test("folder open reuses dirty mode and history and honors composition", async () => {
  const { controller, transport, value } = setup();
  let opens = 0;
  transport.openWorkspaceDocument = (request) => {
    opens++;
    return Promise.resolve(result(request, value));
  };
  await controller.select();
  const editor = controller.getEditor(value.documentId)!;
  controller.updateEditor(
    value.documentId,
    editor.state.update({ changes: { from: 0, insert: "dirty" } })
  );
  controller.toggleReadingMode();
  const before = controller.getEditor(value.documentId);
  await controller.openWorkspaceEntry("root", "entry");
  expect(controller.getEditor(value.documentId)).toBe(before);
  expect(controller.getMode(value.documentId)).toBe("reading");
  expect(controller.isDirty(value.documentId)).toBe(true);
  expect(controller.getSnapshot().tabs).toHaveLength(1);
  controller.registerEditorInteraction(controller.getSnapshot().snapshot!.documentId, () => false);
  expect(controller.canSelectFolder()).toBe(false);
  await controller.openWorkspaceEntry("root", "entry");
  expect(opens).toBe(1);
});
test("backend standalone provenance follows replacement handles without replacing dirty editor", async () => {
  const { controller, transport, value, released } = setup();
  let explicit = false;
  const reply = (request: DocumentRequest) =>
    Promise.resolve(
      result(request, {
        ...value,
        handle: crypto.randomUUID(),
        explicitStandalone: explicit,
      })
    );
  transport.openWorkspaceDocument = reply;
  transport.selectDocument = (request) => {
    explicit = true;
    return reply(request);
  };
  await controller.openWorkspaceEntry("root", "entry");
  expect(controller.getSnapshot().entries[0].explicitStandalone).toBe(false);
  const firstHandle = controller.getSnapshot().entries[0].handle;
  let editor = controller.getEditor(value.documentId)!;
  controller.updateEditor(
    value.documentId,
    editor.state.update({ changes: { from: 0, insert: "dirty" } })
  );
  controller.toggleReadingMode();
  editor = controller.getEditor(value.documentId)!;
  await controller.select();
  expect(controller.getSnapshot().entries[0].explicitStandalone).toBe(true);
  expect(controller.getSnapshot().entries[0].handle).not.toBe(firstHandle);
  expect(released).toContain(firstHandle);
  await controller.openWorkspaceEntry("root", "entry");
  expect(controller.getSnapshot().entries[0].explicitStandalone).toBe(true);
  expect(controller.getEditor(value.documentId)).toBe(editor);
  expect(controller.getMode(value.documentId)).toBe("reading");
  expect(controller.isDirty(value.documentId)).toBe(true);
  expect(undoDepth(editor.state)).toBeGreaterThan(0);
});

test("root clear runs only after discard approval and failed root clear preserves documents", async () => {
  const { transport, value } = setup();
  let approved = false,
    clears = 0;
  const controller = createDocumentController(transport, () =>
    Promise.resolve(approved)
  );
  await controller.select();
  const editor = controller.getEditor(value.documentId)!;
  controller.updateEditor(
    value.documentId,
    editor.state.update({ changes: { from: 0, insert: "dirty" } })
  );
  await controller.clear(() => {
    clears++;
    return Promise.resolve();
  });
  expect(clears).toBe(0);
  expect(controller.isDirty(value.documentId)).toBe(true);
  approved = true;
  await controller.clear(() => Promise.reject(new Error("unavailable")));
  expect(controller.getSnapshot().tabs).toHaveLength(1);
  expect(controller.getSnapshot().frozen).toBe(false);
  await controller.clear(() => {
    clears++;
    return Promise.resolve();
  });
  expect(clears).toBe(1);
  expect(controller.getSnapshot().tabs).toHaveLength(0);
});

test("inactive reading tab distinguishes pending capability refresh from confirmed readonly", async () => {
  const { controller, transport, value } = setup();
  await controller.select();
  controller.toggleReadingMode();
  const other = snapshot("# another");
  transport.selectDocument = (request) =>
    Promise.resolve(result(request, other));
  await controller.select();
  let finish!: () => void;
  transport.checkDocumentWriteCapability = (request) =>
    new Promise((resolve) => {
      finish = () =>
        resolve({
          ...request,
          capability: { writable: true, reason: "writable" },
        });
    });
  const pending = controller.refreshWriteCapability(value.handle, true);
  try {
    const tab = controller
      .getSnapshot()
      .tabs.find((tab) => tab.documentId === value.documentId)!;
    const entry = controller
      .getSnapshot()
      .entries.find((entry) => entry.documentId === value.documentId)!;
    expect(tab.writeCapability).toEqual({
      writable: false,
      reason: "unavailable",
    });
    expect(controller.getMode(value.documentId)).toBe("reading");
    expect(controller.canWrite(value.documentId)).toBe(false);
    expect(documentCapabilitySuffix(tab.writeCapability)).toBe(" · 权限确认中");
    expect(documentCapabilitySuffix(entry.writeCapability)).toBe(
      " · 权限确认中"
    );
  } finally {
    finish();
    await pending;
  }
  expect(controller.canWrite(value.documentId)).toBe(true);
  expect(
    documentCapabilitySuffix(
      controller
        .getSnapshot()
        .tabs.find((tab) => tab.documentId === value.documentId)!
        .writeCapability
    )
  ).toBe("");
  controller.dispose();
});

test("reading is per document, source returns to prior mode and preserves selection/history/dirty", async () => {
  const { controller, transport, value } = setup();
  await controller.select();
  const edit = controller.getEditor(value.documentId)!.state.update({
    changes: { from: 0, insert: "未保存\n" },
    selection: { anchor: 2, head: 4 },
  });
  controller.updateEditor(value.documentId, edit);
  const before = controller.getEditor(value.documentId)!;
  expect(controller.toggleReadingMode()).toBe(true);
  expect(controller.getMode(value.documentId)).toBe("reading");
  expect(controller.getEditor(value.documentId)).toBe(before);
  expect(controller.isDirty(value.documentId)).toBe(true);
  expect(controller.canUndo()).toBe(false);
  expect(controller.runHistory("undo")).toBe(false);
  expect(
    controller.updateEditor(
      value.documentId,
      before.state.update({ changes: { from: 0, insert: "forbidden" } })
    )
  ).toBe(false);
  expect(controller.toggleSourceMode()).toBe(true);
  expect(controller.getMode(value.documentId)).toBe("source");
  expect(controller.canToggleReadingMode()).toBe(false);
  expect(controller.toggleSourceMode()).toBe(true);
  expect(controller.getMode(value.documentId)).toBe("reading");
  expect(controller.getEditor(value.documentId)!.state.selection).toEqual(
    before.state.selection
  );
  const second = snapshot("# B");
  transport.selectDocument = (request) =>
    Promise.resolve(result(request, second));
  await controller.select();
  expect(controller.getMode(second.documentId)).toBe("editing");
  controller.activateTab(value.documentId);
  expect(controller.getMode(value.documentId)).toBe("reading");
  transport.selectDocument = (request) =>
    Promise.resolve(result(request, value));
  await controller.select();
  expect(controller.getMode(value.documentId)).toBe("reading");
  expect(controller.getSnapshot().tabs.length).toBe(2);
  expect(controller.toggleReadingMode()).toBe(true);
  expect(controller.getMode(value.documentId)).toBe("editing");
  expect(controller.runHistory("undo")).toBe(true);
  expect(controller.getEditor(value.documentId)!.state.field(rawText)).toBe(
    value.text
  );
  controller.dispose();
});

test("mode transitions respect IME, frozen state and safe source isolation", async () => {
  const { controller, value } = setup();
  expect(controller.toggleReadingMode()).toBe(false);
  await controller.select();
  controller.registerEditorInteraction(controller.getSnapshot().snapshot!.documentId, () => false);
  expect(controller.toggleReadingMode()).toBe(false);
  expect(controller.toggleSourceMode()).toBe(false);
  controller.registerEditorInteraction(controller.getSnapshot().snapshot!.documentId, () => true);
  controller.beginDiscard();
  expect(controller.toggleReadingMode()).toBe(false);
  controller.endDiscard();
  const fault = controller.getEditorFault(value.documentId)!;
  reportEditorFault(fault, "presentation");
  expect(controller.toggleReadingMode()).toBe(false);
  controller.enterSafeSource(value.documentId, fault);
  expect(controller.getMode(value.documentId)).toBe("source");
  expect(controller.toggleReadingMode()).toBe(false);
  expect(controller.toggleSourceMode()).toBe(false);
  controller.dispose();
});

test("source mode is per-document and cannot mutate raw, revision, save transfer or dirty state", async () => {
  const { controller, transport, value } = setup();
  expect(controller.canToggleSourceMode()).toBe(false);
  await controller.select();
  const before = controller.getEditor(value.documentId)!;
  const transfer = controller.getSaveTransfer(value.documentId);
  expect(controller.toggleSourceMode()).toBe(true);
  expect(controller.getMode(value.documentId)).toBe("source");
  expect(controller.getEditor(value.documentId)!.revision).toBe(
    before.revision
  );
  expect(controller.getEditor(value.documentId)!.state.doc).toBe(
    before.state.doc
  );
  expect(controller.getSaveTransfer(value.documentId)).toBe(transfer);
  expect(controller.getSaveStatus(value.documentId).status).toBe("saved");
  const second = snapshot("second");
  transport.selectDocument = (request) =>
    Promise.resolve(result(request, second));
  await controller.select();
  expect(controller.getMode(second.documentId)).toBe("editing");
  controller.activateTab(value.documentId);
  expect(controller.getMode(value.documentId)).toBe("source");
  controller.registerEditorInteraction(controller.getSnapshot().snapshot!.documentId, () => false);
  expect(controller.toggleSourceMode()).toBe(false);
  controller.registerEditorInteraction(controller.getSnapshot().snapshot!.documentId, () => true);
  controller.beginDiscard();
  expect(controller.toggleSourceMode()).toBe(false);
  controller.endDiscard();
  expect(controller.toggleSourceMode()).toBe(true);
  expect(controller.getMode(value.documentId)).toBe("editing");
});

test("read-only documents can switch presentation but reject source edits", async () => {
  const { controller, value } = setup();
  value.writeCapability = { writable: false, reason: "readonly" };
  await controller.select();
  expect(controller.toggleSourceMode()).toBe(true);
  const editor = controller.getEditor(value.documentId)!;
  expect(
    controller.updateEditor(
      value.documentId,
      editor.state.update({ changes: { from: 0, insert: "x" } })
    )
  ).toBe(false);
  expect(controller.getEditor(value.documentId)!.state.field(rawText)).toBe(
    value.text
  );
});

for (const raw of [
  "==readonly==\r\n\r\nend",
  "^read\\ only^ ~text~\r\n\r\nend",
  ":smile: :+1:\r\n\r\nend",
])
  test("dialect readonly controller rejects edits and preserves raw/history in both modes", async () => {
    const { controller, value } = setup();
    value.text = raw;
    value.byteLength = new TextEncoder().encode(value.text).length;
    value.fidelity = analyzeTextFidelity(value.text);
    value.writeCapability = { writable: false, reason: "readonly" };
    await controller.select();
    for (let mode = 0; mode < 2; mode++) {
      expect(
        prepareEditorViewState(controller, value.documentId)
      ).toBeDefined();
      const before = controller.getEditor(value.documentId)!.state;
      expect(before.readOnly).toBe(true);
      expect(before.facet(EditorView.editable)).toBe(false);
      const depth = undoDepth(before);
      expect(
        controller.updateEditor(
          value.documentId,
          before.update({ changes: { from: 3, insert: "X" } })
        )
      ).toBe(false);
      const after = controller.getEditor(value.documentId)!.state;
      expect(after).toBe(before);
      expect(after.field(rawText)).toBe(value.text);
      expect(undoDepth(after)).toBe(depth);
      expect(controller.isDirty(value.documentId)).toBe(false);
      if (mode === 0) expect(controller.toggleSourceMode()).toBe(true);
    }
  });
test("mode dispatch keeps the current view and scroll effect, and reload retains document mode", async () => {
  const { controller, transport, value } = setup();
  await controller.select();
  const scroll = EditorView.scrollIntoView(2, { y: "start" });
  controller.registerEditorScroll(value.documentId, () => ({ state: controller.getEditor(value.documentId)!.state, effect: scroll }));
  let dispatched = 0;
  controller.registerEditorDispatch(value.documentId, (transaction) => {
    expect(transaction.effects).toContain(scroll);
    expect(transaction.docChanged).toBe(false);
    dispatched++;
    controller.updateEditor(value.documentId, transaction);
  });
  expect(controller.toggleSourceMode()).toBe(true);
  expect(dispatched).toBe(1);
  const pending = deferred<DocumentResponse>();
  transport.readDocument = (request) => {
    void Promise.resolve().then(() => pending.resolve(result(request, value)));
    return pending.promise;
  };
  const reload = controller.reload();
  expect(controller.canToggleSourceMode()).toBe(false);
  expect(controller.toggleSourceMode()).toBe(false);
  await reload;
  expect(controller.getMode(value.documentId)).toBe("source");
});

test("runtime scroll effects follow identical document state and clear on reload/close", async () => {
  const { controller, transport, value } = setup();
  await controller.select();
  const original = controller.getEditor(value.documentId)!.state;
  const effect = EditorView.scrollIntoView(2, { y: "start" });
  const scrollOwner = controller.registerEditorScroll(value.documentId, () => ({ state: original, effect }));
  scrollOwner.captureSnapshot();
  const second = snapshot("second");
  transport.selectDocument = (req) => Promise.resolve(result(req, second));
  await controller.select();
  controller.activateTab(value.documentId);
  expect(controller.getScrollSnapshot(value.documentId)).toBe(effect);
  await controller.reload();
  expect(controller.getScrollSnapshot(value.documentId)).toBeUndefined();
  // A view disposed after a reload must not reintroduce the old document anchor.
  scrollOwner.captureSnapshot();
  expect(controller.getScrollSnapshot(value.documentId)).toBeUndefined();
  const current = controller.getEditor(value.documentId)!.state;
  const nextOwner = controller.registerEditorScroll(value.documentId, () => ({ state: current, effect }));
  nextOwner.captureSnapshot();
  await controller.closeActive();
  expect(controller.getScrollSnapshot(value.documentId)).toBeUndefined();
  nextOwner.captureSnapshot();
  expect(controller.getScrollSnapshot(value.documentId)).toBeUndefined();
});

test("per-document buffer, selection, history and baseline survive switching and reselect", async () => {
  const { controller, transport, value } = setup();
  await controller.select();
  const initial = controller.getEditor(value.documentId)!.state;
  const edit = initial.update({
    changes: { from: 0, insert: "\uFEFF改\n" },
    selection: { anchor: 2 },
  });
  expect(controller.updateEditor(value.documentId, edit)).toBe(true);
  expect(controller.isDirty(value.documentId)).toBe(true);
  const second = snapshot("B\r\n");
  transport.selectDocument = (req) => Promise.resolve(result(req, second));
  await controller.select();
  controller.activateTab(value.documentId);
  expect(controller.getEditor(value.documentId)!.state.doc).toBe(
    edit.state.doc
  );
  expect(controller.getEditor(value.documentId)!.state.selection).toBe(
    edit.state.selection
  );
  transport.selectDocument = (req) => Promise.resolve(result(req, value));
  await controller.select();
  expect(controller.getEditor(value.documentId)!.state.doc).toBe(
    edit.state.doc
  );
  expect(
    controller.getEditor(value.documentId)!.state.selection.main.anchor
  ).toBe(2);
  undo({
    state: controller.getEditor(value.documentId)!.state,
    dispatch: (tr) => {
      controller.updateEditor(value.documentId, tr);
    },
  });
  expect(controller.getEditor(value.documentId)!.state.field(rawText)).toBe(
    value.text
  );
  expect(controller.isDirty(value.documentId)).toBe(false);
});

test("selection-only noncollapsed range survives A to B to A without a text edit", async () => {
  const { controller, transport, value } = setup();
  await controller.select();
  const initial = controller.getEditor(value.documentId)!.state;
  const selected = initial.update({ selection: { anchor: 2, head: 8 } });
  expect(selected.docChanged).toBe(false);
  expect(controller.updateEditor(value.documentId, selected)).toBe(true);
  const second = snapshot("second document");
  transport.selectDocument = (req) => Promise.resolve(result(req, second));
  await controller.select();
  controller.activateTab(value.documentId);
  const restored = controller.getEditor(value.documentId)!.state;
  expect(restored.doc).toBe(selected.state.doc);
  expect(restored.selection).toBe(selected.state.selection);
  expect(restored.selection.main.from).toBe(2);
  expect(restored.selection.main.to).toBe(8);
  expect(restored.selection.main.empty).toBe(false);
});

test("dirty close/clear cancelled preserves state; reload freezes until completed and failed read retains buffer", async () => {
  const { transport, value } = setup();
  let choice = deferred<boolean>();
  const controller = createDocumentController(transport, () => choice.promise);
  await controller.select();
  const edit = controller
    .getEditor(value.documentId)!
    .state.update({ changes: { from: 0, insert: "changed" } });
  controller.updateEditor(value.documentId, edit);
  for (const operation of [controller.closeActive, controller.clear]) {
    choice = deferred<boolean>();
    const promise = operation();
    expect(controller.getSnapshot().frozen).toBe(true);
    expect(
      controller.updateEditor(
        value.documentId,
        edit.state.update({ changes: { from: 0, insert: "lost?" } })
      )
    ).toBe(false);
    choice.resolve(false);
    await promise;
    expect(controller.getEditor(value.documentId)!.state).toBe(edit.state);
    expect(controller.getSnapshot().frozen).toBe(false);
  }
  const response = deferred<unknown>();
  transport.readDocument = () => response.promise;
  choice = deferred<boolean>();
  const reading = controller.reload();
  choice.resolve(true);
  await Promise.resolve();
  await Promise.resolve();
  expect(controller.getSnapshot().frozen).toBe(true);
  expect(
    controller.updateEditor(
      value.documentId,
      edit.state.update({ changes: { from: 0, insert: "lost?" } })
    )
  ).toBe(false);
  response.resolve({ invalid: true });
  await reading;
  expect(controller.getEditor(value.documentId)!.state).toBe(edit.state);
  expect(controller.isDirty(value.documentId)).toBe(true);
  expect(controller.getSnapshot().frozen).toBe(false);
});

test("same-location replacement cannot discard dirty old identity without confirmation", async () => {
  const { transport, value } = setup();
  value.locationId = crypto.randomUUID();
  let approve = false;
  const controller = createDocumentController(transport, () =>
    Promise.resolve(approve)
  );
  await controller.select();
  const edit = controller
    .getEditor(value.documentId)!
    .state.update({ changes: { from: 0, insert: "draft" } });
  controller.updateEditor(value.documentId, edit);
  const replacement = {
    ...snapshot("replacement"),
    locationId: value.locationId,
  };
  transport.selectDocument = (req) => Promise.resolve(result(req, replacement));
  await controller.select();
  expect(controller.getSnapshot().snapshot!.documentId).toBe(value.documentId);
  expect(controller.getEditor(value.documentId)!.state).toBe(edit.state);
  approve = true;
  await controller.select();
  expect(controller.getSnapshot().snapshot!.documentId).toBe(
    replacement.documentId
  );
  expect(controller.getEditor(value.documentId)).toBeUndefined();
});

test("oversized editing is rejected intact; composition prevents destructive transitions", async () => {
  const { controller, value } = setup();
  await controller.select();
  const initial = controller.getEditor(value.documentId)!.state;
  expect(
    controller.updateEditor(
      value.documentId,
      initial.update({ changes: { from: 0, insert: "x".repeat(1024 * 1024) } })
    )
  ).toBe(false);
  expect(controller.getEditor(value.documentId)!.state).toBe(initial);
  controller.registerEditorInteraction(controller.getSnapshot().snapshot!.documentId, () => false);
  await controller.clear();
  await controller.closeActive();
  expect(controller.beginDiscard()).toBe(false);
  expect(controller.getSnapshot().tabs.length).toBe(1);
});

test("selection, unchanged reload and clear preserve raw text and release capability", async () => {
  const { controller, value, released } = setup();
  await controller.select();
  expect(controller.getSnapshot().snapshot).toEqual(value);
  await controller.reload();
  expect(controller.getSnapshot().snapshot).toEqual(value);
  await controller.clear();
  expect(controller.getSnapshot().snapshot).toBeNull();
  expect(released).toEqual([value.handle]);
});

test("cancel and selection errors preserve current document; read error marks old snapshot", async () => {
  const { controller, transport, value } = setup();
  await controller.select();
  transport.selectDocument = (request) =>
    Promise.resolve(result(request, null));
  await controller.select();
  expect(controller.getSnapshot().snapshot).toEqual(value);
  transport.selectDocument = (request) =>
    Promise.resolve({ ...request, ok: false, error: "TOO_LARGE" });
  await controller.select();
  expect(controller.getSnapshot().snapshot).toEqual(value);
  expect(controller.getSnapshot().error).toContain("1 MiB");
  transport.readDocument = (request) =>
    Promise.resolve({ ...request, ok: false, error: "FILE_CHANGED" });
  await controller.reload();
  expect(controller.getSnapshot().snapshot).toEqual(value);
  expect(controller.getSnapshot().stale).toBe(true);
  await controller.select();
  expect(controller.getSnapshot().stale).toBe(true);
  transport.selectDocument = () =>
    Promise.reject(new Error("connection failed"));
  await controller.select();
  expect(controller.getSnapshot().stale).toBe(true);
});

test("late reads cannot overwrite a newer selection", async () => {
  const { controller, transport, cancelled } = setup();
  await controller.select();
  const delayed = deferred<unknown>();
  let pending!: DocumentRequest;
  transport.readDocument = (request) => {
    pending = request;
    return delayed.promise;
  };
  const reload = controller.reload();
  const next = snapshot("new");
  transport.selectDocument = (request) =>
    Promise.resolve(result(request, next));
  await controller.select();
  expect(cancelled).toContain(pending.requestId);
  delayed.resolve(result(pending, snapshot("old")));
  await reload;
  expect(controller.getSnapshot().snapshot).toEqual(next);
});

test("clearing during selection discards result and releases its capability", async () => {
  const { controller, transport, value, released, cancelled } = setup();
  const delayed = deferred<unknown>();
  let pending!: DocumentRequest;
  transport.selectDocument = (request) => {
    pending = request;
    return delayed.promise;
  };
  const select = controller.select();
  await controller.clear();
  expect(cancelled).toEqual([pending.requestId]);
  delayed.resolve(result(pending, value));
  await select;
  expect(controller.getSnapshot().snapshot).toBeNull();
  expect(released).toContain(value.handle);
});

test("version regression, identity mismatch and malformed replies are rejected", async () => {
  const { controller, transport, value } = setup();
  value.revision = 2;
  await controller.select();
  for (const next of [
    { ...value, revision: 1 },
    { ...value, documentId: crypto.randomUUID() },
    { ...value, hash: "b".repeat(64) },
  ]) {
    transport.readDocument = (request) =>
      Promise.resolve(result(request, next));
    await controller.reload();
    expect(controller.getSnapshot().snapshot).toEqual(value);
    expect(controller.getSnapshot().error).not.toBeNull();
  }
  transport.readDocument = () => Promise.reject(new Error("secret path"));
  await controller.reload();
  expect(controller.getSnapshot().error).not.toContain("secret");
  const request: DocumentRequest = { protocolVersion: 1, requestId: "test" };
  expect(isDocumentResponse(result(request, value), "wrong")).toBe(false);
  expect(
    isDocumentResponse(result(request, { ...value, byteLength: 0 }), "test")
  ).toBe(false);
  expect(
    isDocumentResponse({ ...request, ok: false, error: "toString" }, "test")
  ).toBe(false);
});

test("standalone list accumulates lightweight leaves, switches by handle and deduplicates canonical location", async () => {
  const confirmations: string[] = [];
  const { controller, transport, value, released } = setup((message) => {
    confirmations.push(message);
    return Promise.resolve(true);
  });
  value.locationId = crypto.randomUUID();
  await controller.select();
  const second = {
    ...snapshot("second"),
    locationId: crypto.randomUUID(),
    fileName: "other.markdown",
  };
  transport.selectDocument = (request) =>
    Promise.resolve(result(request, second));
  await controller.select();
  expect(controller.getSnapshot().entries).toHaveLength(2);
  expect(controller.getSnapshot().entries[0]).not.toHaveProperty("text");
  expect(released).toEqual([]);
  transport.readDocument = (request) => Promise.resolve(result(request, value));
  await controller.activate(controller.getSnapshot().entries[0]);
  expect(controller.getSnapshot().snapshot).toEqual(value);
  const replaced = { ...snapshot("replaced"), locationId: value.locationId };
  transport.selectDocument = (request) =>
    Promise.resolve(result(request, replaced));
  await controller.select();
  expect(controller.getSnapshot().entries).toHaveLength(2);
  expect(controller.getSnapshot().entries[0]?.handle).toBe(replaced.handle);
  expect(confirmations).toHaveLength(1);
  await controller.clear();
  expect(controller.getSnapshot().entries).toEqual([]);
  expect(released).toEqual([value.handle, replaced.handle, second.handle]);
});

test("tabs retain stale markers independently and repeated close/reopen releases scroll state", async () => {
  const { controller, transport, value } = setup();
  await controller.select();
  const second = snapshot("second");
  transport.selectDocument = (request) =>
    Promise.resolve(result(request, second));
  await controller.select();
  transport.readDocument = (request) =>
    Promise.resolve({ ...request, ok: false, error: "READ_FAILED" });
  await controller.reload();
  expect(controller.getSnapshot().stale).toBe(true);
  controller.activateTab(value.documentId);
  expect(controller.getSnapshot().stale).toBe(false);
  controller.activateTab(second.documentId);
  expect(controller.getSnapshot().stale).toBe(true);
  await controller.closeActive();
  expect(controller.getSnapshot().snapshot?.documentId).toBe(value.documentId);
  expect(controller.getSnapshot().stale).toBe(false);
  let reads = 0;
  transport.readDocument = (request) => {
    reads++;
    return Promise.resolve(result(request, second));
  };
  for (let i = 0; i < 20; i++) {
    await controller.activate(controller.getSnapshot().entries[1]);
    expect(controller.getSnapshot().tabs).toHaveLength(2);
    controller.registerEditorScroll(second.documentId, () => undefined).savePosition(controller.getEditor(second.documentId)!.state, 50);
    await controller.closeActive();
    expect(controller.getSnapshot().tabs).toHaveLength(1);
    expect(controller.getScrollPosition(second.documentId)).toBe(0);
    expect(controller.getSnapshot().entries).toHaveLength(2);
  }
  expect(reads).toBe(20);
});

test("failed or cancelled addition never changes standalone leaves", async () => {
  const { controller, transport, value } = setup();
  await controller.select();
  const entries = controller.getSnapshot().entries;
  transport.selectDocument = (request) =>
    Promise.resolve(result(request, null));
  await controller.select();
  expect(controller.getSnapshot().entries).toBe(entries);
  transport.selectDocument = (request) =>
    Promise.resolve({ ...request, ok: false, error: "TOO_LARGE" });
  await controller.select();
  expect(controller.getSnapshot().entries).toBe(entries);
  expect(controller.getSnapshot().snapshot).toBe(value);
});

test("fidelity follows selection, activation and reload atomically; malformed facts keep the old snapshot", async () => {
  const { controller, transport } = setup();
  const first = snapshot("\ufeffA\r\n");
  const second = snapshot("B\n\r");
  transport.selectDocument = (request) =>
    Promise.resolve(result(request, first));
  await controller.select();
  transport.selectDocument = (request) =>
    Promise.resolve(result(request, second));
  await controller.select();
  expect(controller.getSnapshot().snapshot?.fidelity).toEqual(
    analyzeTextFidelity(second.text)
  );
  transport.readDocument = (request) => Promise.resolve(result(request, first));
  await controller.activate(controller.getSnapshot().entries[0]);
  expect(controller.getSnapshot().snapshot?.fidelity).toEqual(
    analyzeTextFidelity(first.text)
  );
  const changed = {
    ...first,
    text: "A\n",
    byteLength: 2,
    hash: "b".repeat(64),
    revision: 2,
    fidelity: analyzeTextFidelity("A\n"),
  };
  transport.readDocument = (request) =>
    Promise.resolve(result(request, changed));
  await controller.reload();
  expect(controller.getSnapshot().snapshot).toEqual(changed);
  transport.readDocument = (request) =>
    Promise.resolve(
      result(request, { ...changed, fidelity: analyzeTextFidelity("plain") })
    );
  await controller.reload();
  expect(controller.getSnapshot().snapshot).toBe(changed);
  expect(controller.getSnapshot().stale).toBe(true);
  transport.selectDocument = (request) =>
    Promise.resolve({ ...request, ok: false, error: "INVALID_UTF8" });
  await controller.select();
  expect(controller.getSnapshot().error).toContain("外部工具");
  expect(controller.getSnapshot().snapshot).toBe(changed);
  transport.selectDocument = (request) =>
    Promise.resolve(result(request, null));
  await controller.select();
  expect(controller.getSnapshot().snapshot).toBe(changed);
  expect(controller.getSnapshot().entries).toHaveLength(2);
});

test("viewport ownership selects active document while inactive cleanup cannot release another view", async () => {
  const { controller, transport, value: a } = setup();
  const b = snapshot("viewport-b");
  await controller.select();
  const calls: string[] = [];
  const collect = (id: string, offset: number) => () => {
    calls.push(id);
    return { from: 0, offset, ratio: 0.5, revision: controller.getEditor(id)!.revision };
  };
  const firstA = controller.registerViewportCapture(a.documentId, collect(a.documentId, -10));
  transport.selectDocument = request => Promise.resolve(result(request, b));
  await controller.select();
  const firstB = controller.registerViewportCapture(b.documentId, collect(b.documentId, -20));
  calls.length = 0;
  controller.captureCurrentViewport();
  expect(calls).toEqual([b.documentId]);
  firstA.capture(); // explicit cleanup may capture its own still-live inactive document
  expect(controller.getViewport(a.documentId)?.offset).toBe(-10);
  expect(controller.getViewport(b.documentId)?.offset).toBe(-20);
  const nextA = controller.registerViewportCapture(a.documentId, collect(a.documentId, -30));
  firstA.release();
  firstA.capture();
  nextA.capture();
  expect(controller.getViewport(a.documentId)?.offset).toBe(-30);
  calls.length = 0;
  controller.captureCurrentViewport();
  expect(calls).toEqual([b.documentId]);
  controller.activateTab(a.documentId);
  const before = controller.getEditor(a.documentId)!;
  controller.updateEditor(a.documentId, before.state.update({ changes: { from: 0, insert: "draft" } }));
  const edited = controller.getEditor(a.documentId)!;
  nextA.capture();
  expect(controller.getViewport(a.documentId)?.revision).toBe(edited.revision);
  expect(controller.getEditor(a.documentId)).toBe(edited);
  nextA.release(); firstB.release(); controller.dispose();
});

test("viewport capture rejects stale revision, changed state during collect, errors and superseded tokens", async () => {
  const { controller, value } = setup();
  await controller.select();
  const id = value.documentId;
  const good = controller.registerViewportCapture(id, () => ({ from: 0, offset: -7, ratio: 0.3, revision: 0 }));
  good.capture();
  const baseline = controller.getViewport(id);
  const throwing = controller.registerViewportCapture(id, () => { throw Error("detached geometry"); });
  expect(() => throwing.capture()).not.toThrow();
  expect(controller.getViewport(id)).toBe(baseline);
  const stale = controller.registerViewportCapture(id, () => ({ from: 0, offset: -99, ratio: 0.3, revision: 9 }));
  stale.capture();
  expect(controller.getViewport(id)).toBe(baseline);
  const mutating = controller.registerViewportCapture(id, () => {
    const editor = controller.getEditor(id)!;
    controller.updateEditor(id, editor.state.update({ selection: { anchor: 1 } }));
    return { from: 0, offset: -99, ratio: 0.3, revision: editor.revision };
  });
  mutating.capture();
  expect(controller.getViewport(id)).toBe(baseline);
  const replacing = controller.registerViewportCapture(id, () => {
    controller.registerViewportCapture(id, () => undefined);
    return { from: 0, offset: -99, ratio: 0.3, revision: 0 };
  });
  replacing.capture();
  expect(controller.getViewport(id)).toBe(baseline);
  controller.dispose();
});

test("viewport registration cannot revive across reload, close/reopen or disposal", async () => {
  const { controller, value } = setup();
  await controller.select();
  const id = value.documentId;
  let calls = 0;
  const old = controller.registerViewportCapture(id, () => {
    calls++;
    return { from: 0, offset: -9, ratio: 0.1, revision: 0 };
  });
  old.capture();
  await controller.select(); // reselect preserves this editor incarnation
  const reselectedCalls = calls;
  old.capture();
  expect(calls).toBe(reselectedCalls + 1);
  await controller.reload();
  const count = calls;
  const stored = controller.getViewport(id);
  expect(stored?.offset).toBe(-9); // reload retains its historic viewport data policy
  old.capture();
  expect(calls).toBe(count);
  expect(controller.getViewport(id)).toBe(stored);
  const fresh = controller.registerViewportCapture(id, () => ({ from: 0, offset: -12, ratio: 0.2, revision: 0 }));
  old.release(); fresh.capture();
  expect(controller.getViewport(id)?.offset).toBe(-12);
  await controller.closeActive();
  expect(controller.getViewport(id)).toBeUndefined();
  await controller.select();
  fresh.capture();
  expect(controller.getViewport(id)).toBeUndefined();
  const newest = controller.registerViewportCapture(id, () => ({ from: 0, offset: -15, ratio: 0.2, revision: 0 }));
  controller.dispose(); newest.capture();
  expect(controller.getViewport(id)).toBeUndefined();
});

test("owned scroll captures before parser pause, including pixel fallback without a scroll event", async () => {
  const { controller, transport, value: a } = setup();
  const b = snapshot("scroll-b");
  await controller.select();
  const viewState = controller.getEditor(a.documentId)!.state;
  const effect = EditorView.scrollIntoView(1);
  const owner = controller.registerEditorScroll(a.documentId, () => ({ state: viewState, effect, offset: 147 }));
  transport.selectDocument = request => Promise.resolve(result(request, b));
  await controller.select();
  expect(controller.getEditor(a.documentId)!.state).not.toBe(viewState);
  expect(controller.getScrollSnapshot(a.documentId)).toBe(effect);
  expect(controller.getScrollPosition(a.documentId)).toBe(147);
  owner.savePosition(viewState, 999); // old cleanup is now stale after parser pause
  expect(owner.captureSnapshot()).toBeUndefined();
  expect(controller.getScrollPosition(a.documentId)).toBe(147);
  controller.activateTab(a.documentId);
  expect(controller.getScrollSnapshot(a.documentId)).toBe(effect);
  controller.dispose();
});

test("scroll registration isolates replacement cleanup and rejects old sessions, state and closed lifetimes", async () => {
  const { controller, value } = setup();
  await controller.select();
  const id = value.documentId;
  const initial = controller.getEditor(id)!.state;
  let calls = 0;
  const old = controller.registerEditorScroll(id, () => { calls++; return { state: initial, offset: 80 }; });
  const next = controller.registerEditorScroll(id, () => ({ state: controller.getEditor(id)!.state, offset: 100 }));
  old.release(); old.savePosition(initial, 900); old.captureSnapshot();
  expect(calls).toBe(0);
  next.savePosition(initial, 120);
  expect(controller.getScrollPosition(id)).toBe(120);
  const editor = controller.getEditor(id)!;
  controller.updateEditor(id, editor.state.update({ selection: { anchor: 1 } }));
  next.savePosition(initial, 900);
  expect(controller.getScrollPosition(id)).toBe(120);
  expect(next.captureSnapshot()).toBeUndefined();
  expect(controller.getScrollPosition(id)).toBe(100);
  await controller.reload();
  expect(controller.getScrollPosition(id)).toBe(100);
  next.savePosition(controller.getEditor(id)!.state, 900);
  next.captureSnapshot();
  expect(controller.getScrollPosition(id)).toBe(100);
  const fresh = controller.registerEditorScroll(id, () => ({ state: controller.getEditor(id)!.state, offset: 150 }));
  next.release(); fresh.captureSnapshot();
  expect(controller.getScrollPosition(id)).toBe(150);
  await controller.closeActive();
  await controller.select();
  fresh.savePosition(controller.getEditor(id)!.state, 900);
  expect(controller.getScrollPosition(id)).toBe(0);
  controller.dispose();
});

test("mode capture handles geometry failure, recursion and reentrant activation without stale dispatch", async () => {
  const { controller, transport, value: a } = setup();
  await controller.select();
  controller.registerEditorScroll(a.documentId, () => { throw Error("geometry"); });
  expect(controller.toggleSourceMode()).toBe(true);
  expect(controller.getMode(a.documentId)).toBe("source");
  const effect = EditorView.scrollIntoView(1);
  let captures = 0;
  const recursive = controller.registerEditorScroll(a.documentId, () => {
    captures++;
    expect(recursive.captureSnapshot()).toBeUndefined();
    return { state: controller.getEditor(a.documentId)!.state, effect, offset: -1 };
  });
  expect(controller.toggleSourceMode()).toBe(true);
  expect(captures).toBe(1);
  expect(controller.getScrollSnapshot(a.documentId)).toBe(effect);
  expect(controller.getScrollPosition(a.documentId)).toBe(0);
  recursive.release();
  const b = snapshot("scroll-switch");
  transport.selectDocument = request => Promise.resolve(result(request, b));
  await controller.select();
  controller.activateTab(a.documentId);
  controller.registerEditorScroll(a.documentId, () => {
    const before = controller.getEditor(a.documentId)!.state;
    controller.activateTab(b.documentId);
    return { state: before, effect, offset: 999 };
  });
  expect(controller.toggleSourceMode()).toBe(false);
  expect(controller.getSnapshot().snapshot?.documentId).toBe(b.documentId);
  expect(controller.getMode(a.documentId)).toBe("editing");
  expect(controller.getMode(b.documentId)).toBe("editing");
  expect(controller.getScrollPosition(a.documentId)).toBe(0);
  controller.dispose();
});

test("accepted pixel-only capture replaces old snapshot priority; invalid pixels do not discard a valid effect", async () => {
  const { controller, value } = setup();
  await controller.select();
  const id = value.documentId, state = controller.getEditor(id)!.state;
  const effect = EditorView.scrollIntoView(1);
  controller.registerEditorScroll(id, () => ({ state, effect, offset: 60 })).captureSnapshot();
  expect(controller.getScrollSnapshot(id)).toBe(effect);
  controller.registerEditorScroll(id, () => ({ state, effect, offset: -1 })).captureSnapshot();
  expect(controller.getScrollSnapshot(id)).toBe(effect);
  expect(controller.getScrollPosition(id)).toBe(60);
  controller.registerEditorScroll(id, () => ({ state, offset: NaN })).captureSnapshot();
  expect(controller.getScrollSnapshot(id)).toBe(effect);
  controller.registerEditorScroll(id, () => ({ state, offset: 120 })).captureSnapshot();
  expect(controller.getScrollSnapshot(id)).toBeUndefined();
  expect(controller.getScrollPosition(id)).toBe(120);
  controller.dispose();
});

test("owned editor dispatch routes active commands only to the matching document and release token", async () => {
  const { controller, transport, value: a } = setup();
  const b = snapshot("dispatch-b");
  await controller.select();
  let editor = controller.getEditor(a.documentId)!;
  controller.updateEditor(a.documentId, editor.state.update({ changes: { from: 0, insert: "draft" } }));
  let oldCalls = 0, aCalls = 0, bCalls = 0;
  const oldA = controller.registerEditorDispatch(a.documentId, () => { oldCalls++; });
  const releaseA = controller.registerEditorDispatch(a.documentId, tx => { aCalls++; controller.updateEditor(a.documentId, tx); });
  oldA();
  transport.selectDocument = request => Promise.resolve(result(request, b));
  await controller.select();
  const releaseB = controller.registerEditorDispatch(b.documentId, tx => { bCalls++; controller.updateEditor(b.documentId, tx); });
  expect(controller.toggleSourceMode()).toBe(true);
  expect(bCalls).toBe(1); expect(aCalls).toBe(0);
  controller.activateTab(a.documentId);
  expect(controller.runHistory("undo")).toBe(true);
  expect(aCalls).toBe(1); expect(bCalls).toBe(1); expect(oldCalls).toBe(0);
  expect(controller.getEditor(a.documentId)!.state.field(rawText)).toBe(a.text);
  const reject = controller.registerEditorDispatch(a.documentId, () => undefined);
  const before = controller.getEditor(a.documentId)!.state;
  expect(controller.runHistory("redo")).toBe(false);
  expect(controller.toggleSourceMode()).toBe(false);
  expect(controller.getEditor(a.documentId)!.state).toBe(before);
  reject(); releaseA(); releaseB();
  expect(controller.runHistory("redo")).toBe(true); // no-view fallback remains
  editor = controller.getEditor(a.documentId)!;
  expect(editor.state.field(rawText)).toBe("draft" + a.text);
  controller.dispose();
});

test("dispatch acknowledges only accepted exact transactions, including subsequent state changes and post-accept throws", async () => {
  const { controller, value } = setup();
  await controller.select();
  const id = value.documentId;
  controller.registerEditorDispatch(id, tx => {
    controller.updateEditor(id, tx);
    const next = controller.getEditor(id)!.state;
    controller.updateEditor(id, next.update({ selection: { anchor: 1 } }));
  });
  expect(controller.toggleSourceMode()).toBe(true);
  expect(controller.getMode(id)).toBe("source");
  expect(controller.getEditor(id)!.state.selection.main.head).toBe(1);
  controller.registerEditorDispatch(id, tx => {
    controller.updateEditor(id, tx);
    throw Error("view followup after accepted transaction");
  });
  expect(controller.toggleSourceMode()).toBe(true);
  expect(controller.getMode(id)).toBe("editing");
  controller.registerEditorDispatch(id, tx => {
    // A different transaction is not acknowledgement of the requested mode change.
    controller.updateEditor(id, tx.startState.update({ selection: { anchor: 0 } }));
  });
  expect(controller.toggleSourceMode()).toBe(false);
  expect(controller.getMode(id)).toBe("editing");
  controller.dispose();
});

test("reload and close remove old dispatch ownership and old cleanup cannot remove replacement", async () => {
  const { controller, value } = setup();
  await controller.select();
  const id = value.documentId;
  let oldCalls = 0, newCalls = 0;
  const old = controller.registerEditorDispatch(id, tx => { oldCalls++; controller.updateEditor(id, tx); });
  await controller.reload();
  const fresh = controller.registerEditorDispatch(id, tx => { newCalls++; controller.updateEditor(id, tx); });
  old();
  expect(controller.toggleSourceMode()).toBe(true);
  expect(oldCalls).toBe(0); expect(newCalls).toBe(1);
  await controller.closeActive(); await controller.select();
  fresh();
  expect(controller.toggleSourceMode()).toBe(true);
  expect(newCalls).toBe(1);
  controller.dispose();
});

test("accepted mode dispatch preserves a nested newer mode transition", async () => {
  const { controller, value } = setup();
  await controller.select();
  const id = value.documentId;
  let nested = false;
  controller.registerEditorDispatch(id, tx => {
    controller.updateEditor(id, tx);
    if (!nested) {
      nested = true;
      expect(controller.toggleSourceMode()).toBe(true);
      expect(controller.toggleReadingMode()).toBe(true);
    }
  });
  expect(controller.toggleSourceMode()).toBe(true);
  expect(controller.getMode(id)).toBe("reading"); // outer completion must not erase newer mode
  controller.dispose();
});

test("interaction checks belong only to the active incarnation and registration", async () => {
  const { controller: c, value: a, transport } = setup();
  const absent = c.registerEditorInteraction("absent", () => false);
  absent.notify();
  await c.select();
  const b = snapshot("second");
  transport.selectDocument = request => Promise.resolve(result(request, b));
  await c.select();
  let backgroundCalls = 0;
  const background = c.registerEditorInteraction(a.documentId, () => { backgroundCalls++; return false; });
  expect(c.canToggleSourceMode()).toBe(true);
  const before = c.getSnapshot();
  background.notify();
  expect(c.getSnapshot()).toBe(before);
  expect(backgroundCalls).toBe(0);
  let composing = true;
  const old = c.registerEditorInteraction(b.documentId, () => !composing);
  expect(c.canToggleSourceMode()).toBe(false);
  c.activateTab(a.documentId);
  expect(c.getSnapshot().snapshot?.documentId).toBe(b.documentId);
  composing = false;
  old.notify();
  transport.readDocument = request => Promise.resolve(result(request, b));
  await c.reload();
  composing = true;
  expect(c.canToggleSourceMode()).toBe(true);
  const fresh = c.registerEditorInteraction(b.documentId, () => false);
  const current = c.getSnapshot();
  old.notify(); old.release();
  expect(c.getSnapshot()).toBe(current);
  expect(c.canToggleSourceMode()).toBe(false);
  fresh.release();
  expect(c.canToggleSourceMode()).toBe(true);
  background.release(); absent.release(); c.dispose();
});

test("interaction exceptions and synchronous owner replacement reject the checked operation", async () => {
  const { controller: c, value } = setup();
  await c.select();
  const thrown = c.registerEditorInteraction(value.documentId, () => { throw Error("geometry-independent guard failure"); });
  expect(c.canToggleSourceMode()).toBe(false);
  thrown.release();
  let replace = false;
  c.registerEditorInteraction(value.documentId, () => {
    if (replace) c.registerEditorInteraction(value.documentId, () => true);
    return true;
  });
  replace = true;
  expect(c.canToggleSourceMode()).toBe(false);
  expect(c.canToggleSourceMode()).toBe(true);
  c.dispose();
});

test("grouped editor command owners route each active view and reject stale cleanup or reload", async () => {
  const { controller: c, value: a, transport } = setup();
  await c.select(); c.toggleSourceMode();
  const b = snapshot("second");
  transport.selectDocument = request => Promise.resolve(result(request, b));
  await c.select(); c.toggleSourceMode();
  const calls: string[] = [];
  const targets = (id: string) => ({
    sourceSelection: { ready: () => true, run: () => { calls.push(`${id}:selection`); return true; } },
    listInput: { ready: () => true, run: () => { calls.push(`${id}:list`); return true; } },
    indentation: { ready: () => true, run: () => { calls.push(`${id}:indent`); return true; } },
    scheduleWrapping: () => { calls.push(`${id}:wrap`); },
  });
  const oldB = c.registerEditorCommandTargets(b.documentId, targets("old"));
  const releaseA = c.registerEditorCommandTargets(a.documentId, targets("a"));
  const releaseB = c.registerEditorCommandTargets(b.documentId, targets("b"));
  oldB();
  expect(c.runSourceSelection("above", b.documentId)).toBe(true);
  expect(c.runListInput(false, b.documentId)).toBe(true);
  expect(c.runSourceIndentation(true, b.documentId)).toBe(true);
  c.setSourceWrapping(false);
  expect(calls).toEqual(["b:selection", "b:list", "b:indent", "b:wrap"]);
  c.activateTab(a.documentId);
  expect(c.runListInput(false, b.documentId)).toBe(false);
  expect(c.runListInput(false, a.documentId)).toBe(true);
  releaseB();
  expect(c.runSourceIndentation(false, a.documentId)).toBe(true);
  transport.readDocument = request => Promise.resolve(result(request, a));
  await c.reload();
  expect(c.canRunListInput()).toBe(false);
  c.registerEditorCommandTargets(a.documentId, { listInput: targets("new").listInput });
  releaseA();
  expect(c.runListInput(false, a.documentId)).toBe(true);
  expect(c.canIndentSource()).toBe(false);
  expect(c.canRunSourceSelection()).toBe(false);
  c.dispose();
});

for (const kind of ["sourceSelection", "listInput", "indentation"] as const) {
  test(`command ${kind} rejects owner replacement and recursive ready before dispatch`, async () => {
    const { controller: c, value } = setup();
    await c.select(); c.toggleSourceMode();
    let calls = 0;
    const run = () => {
      if (kind === "sourceSelection") return c.runSourceSelection("above", value.documentId);
      if (kind === "listInput") return c.runListInput(false, value.documentId);
      return c.runSourceIndentation(false, value.documentId);
    };
    c.registerEditorCommandTargets(value.documentId, { [kind]: {
      ready: () => {
        expect(run()).toBe(false);
        c.registerEditorCommandTargets(value.documentId, { [kind]: { ready: () => true, run: () => { calls++; return true; } } });
        return true;
      },
      run: () => { calls += 100; return true; },
    } });
    expect(run()).toBe(false);
    expect(calls).toBe(0);
    expect(run()).toBe(true);
    expect(calls).toBe(1);
    c.registerEditorCommandTargets(value.documentId, { [kind]: { ready: () => { throw Error("ready"); }, run: () => true } });
    expect(run()).toBe(false);
    c.dispose();
  });
}

test("quick focus targets preserve active ownership, missing after reload, and ready replacement rejection", async () => {
  const { controller: c, value: a, transport } = setup();
  await c.select();
  const b = snapshot("b");
  transport.selectDocument = request => Promise.resolve(result(request, b));
  await c.select();
  const calls: string[] = [];
  const old = c.registerQuickFocusTarget(b.documentId, { ready: () => true, focus: () => { calls.push("old"); } });
  c.registerQuickFocusTarget(a.documentId, { ready: () => true, focus: () => { calls.push("a"); } });
  c.registerQuickFocusTarget(b.documentId, { ready: () => true, focus: () => { calls.push("b"); } });
  old();
  expect(c.focusQuickDocument(b.documentId)).toBe("focused");
  expect(calls).toEqual(["b"]);
  transport.readDocument = request => Promise.resolve(result(request, b));
  await c.reload();
  expect(c.focusQuickDocument(b.documentId)).toBe("missing");
  c.registerQuickFocusTarget(b.documentId, { ready: () => {
    expect(c.focusQuickDocument(b.documentId)).toBe("blocked");
    c.registerQuickFocusTarget(b.documentId, { ready: () => true, focus: () => { calls.push("new"); } });
    return true;
  }, focus: () => { calls.push("invalid"); } });
  expect(c.focusQuickDocument(b.documentId)).toBe("blocked");
  expect(calls).toEqual(["b"]);
  expect(c.focusQuickDocument(b.documentId)).toBe("focused");
  expect(calls).toEqual(["b", "new"]);
  c.dispose();
});

test("fold command ownership routes explicit kinds and preserves readonly mode rules", async () => {
  const { controller: c, value: a, transport } = setup();
  a.writeCapability = { writable: false, reason: "readonly" };
  await c.select();
  const b = snapshot("# second\nbody");
  transport.selectDocument = request => Promise.resolve(result(request, b));
  await c.select(); c.activateTab(a.documentId);
  const calls: unknown[] = [];
  const old = c.registerEditorCommandTargets(a.documentId, { folding: { ready: () => true, run: () => { calls.push("old"); return true; } } });
  c.registerEditorCommandTargets(a.documentId, { folding: { ready: () => true, run: action => { calls.push(action); return true; } } });
  c.registerEditorCommandTargets(b.documentId, { folding: { ready: () => true, run: () => { calls.push("background"); return true; } } });
  old();
  expect(c.canWrite(a.documentId)).toBe(false);
  expect(c.runEditorFold()).toBe(true);
  expect(c.runEditorFold({ kind: "frontmatter", heading: 0 })).toBe(true);
  expect(c.toggleSourceMode()).toBe(true);
  expect(c.canRunEditorFold("frontmatter")).toBe(false);
  expect(c.runEditorFold({ kind: "frontmatter" })).toBe(false);
  expect(c.runEditorFold({ kind: "fencedCode", unfoldFrom: 1, unfoldTo: 3 })).toBe(true);
  expect(calls).toEqual([{ kind: "heading" }, { kind: "frontmatter", heading: 0 }, { kind: "fencedCode", unfoldFrom: 1, unfoldTo: 3 }]);
  const interaction = c.registerEditorInteraction(a.documentId, () => false);
  expect(c.runEditorFold()).toBe(false); interaction.release();
  c.setEditorInputBlocked(true); expect(c.runEditorFold()).toBe(false); c.setEditorInputBlocked(false);
  c.beginDiscard(); expect(c.runEditorFold()).toBe(false); c.endDiscard();
  transport.readDocument = request => Promise.resolve(result(request, a));
  await c.reload();
  expect(c.canRunEditorFold()).toBe(false);
  c.dispose();
});

test("collapsing the active split view never redirects folds to another mounted editor", async () => {
  const { controller: ordinary, transport, value: main } = setup();
  const c = createDocumentController(transport, undefined, undefined, undefined, { activeDocumentInputOnly: true });
  const side = snapshot("# side\nbody");
  const calls: string[] = [];
  function mount(id: string, label: string) {
    const view = c.registerVisibleImageView(id)!;
    const release = c.registerEditorCommandTargets(id, {
      folding: {
        ready: () => true,
        run: ({ kind }) => { calls.push(`${label}:${kind}`); return true; },
      },
    });
    return () => { release(); view.release(); };
  }
  try {
    await c.select();
    const releaseMain = mount(main.documentId, "main");
    transport.selectDocument = request => Promise.resolve(result(request, side));
    await c.select();
    const collapse = mount(side.documentId, "side");
    expect(c.runEditorFold()).toBe(true);
    collapse();
    for (const kind of ["heading", "fencedCode", "frontmatter"] as const) {
      expect(c.canRunEditorFold(kind)).toBe(false);
      expect(c.runEditorFold({ kind })).toBe(false);
    }
    c.activateTab(main.documentId);
    const releaseSide = mount(side.documentId, "remounted");
    expect(c.runEditorFold({ kind: "frontmatter" })).toBe(true);
    c.activateTab(side.documentId);
    expect(c.toggleSourceMode()).toBe(true);
    expect(c.runEditorFold({ kind: "frontmatter" })).toBe(false);
    expect(c.runEditorFold({ kind: "fencedCode" })).toBe(true);
    expect(c.runEditorFold()).toBe(true);
    expect(calls).toEqual(["side:heading", "main:frontmatter", "remounted:fencedCode", "remounted:heading"]);
    releaseSide();
    releaseMain();
  } finally {
    c.dispose();
    ordinary.dispose();
  }
});

test("fold readiness cannot redirect an admitted command to another owner", async () => {
  const { controller: c, value } = setup();
  await c.select();
  let calls = 0;
  c.registerEditorCommandTargets(value.documentId, { folding: {
    ready: () => {
      expect(c.runEditorFold()).toBe(false);
      c.registerEditorCommandTargets(value.documentId, { folding: { ready: () => true, run: () => { calls++; return true; } } });
      return true;
    },
    run: () => { calls += 100; return true; },
  } });
  expect(c.runEditorFold()).toBe(false);
  expect(calls).toBe(0);
  expect(c.runEditorFold()).toBe(true);
  expect(calls).toBe(1);
  c.dispose();
});

test("default controllers retain existing inactive-buffer transaction behavior", async () => {
  const { controller: c, value: a, transport } = setup();
  await c.select();
  const b = snapshot("second");
  transport.selectDocument = request => Promise.resolve(result(request, b));
  await c.select();
  const old = c.getEditor(a.documentId)!.state;
  expect(c.updateEditor(a.documentId, old.update({ changes: { from: 0, insert: "background" } }))).toBe(true);
  expect(c.getSnapshot().snapshot?.documentId).toBe(b.documentId);
  c.dispose();
});

test("workspace open receipts acknowledge only adopted documents and preserve live drafts on reuse", async () => {
  const { controller: c, value: a, transport } = setup();
  await c.select();
  const b = snapshot("second");
  let calls = 0;
  transport.openWorkspaceDocument = request => { calls++; return Promise.resolve(result(request, b)); };
  expect(await c.openWorkspaceEntryWithReceipt("root", "node")).toEqual({ documentId: b.documentId, handle: b.handle, kind: "opened" });
  const editor = c.getEditor(b.documentId)!.state;
  c.updateEditor(b.documentId, editor.update({ changes: { from: 0, insert: "draft" } }));
  c.activateTab(a.documentId);
  expect(await c.activateWithReceipt(c.getSnapshot().entries.find(entry => entry.documentId === b.documentId)!)).toEqual({ documentId: b.documentId, handle: b.handle, kind: "reused" });
  expect(calls).toBe(1);
  expect(c.getEditor(b.documentId)!.state.field(rawText)).toBe("draftsecond");
  expect(c.runHistory("undo", b.documentId)).toBe(true);
  await c.closeTab(b.documentId);
  expect(await c.openWorkspaceEntryWithReceipt("root", "node")).toEqual({ documentId: b.documentId, handle: b.handle, kind: "opened" });
  expect(calls).toBe(2);
  c.dispose();
});

test("failed cancelled and late workspace opens never receipt the prior active document", async () => {
  const { controller: c, value: a, transport, released } = setup();
  await c.select();
  transport.openWorkspaceDocument = request => Promise.resolve({ ...request, ok: false, error: "UNAVAILABLE" });
  expect(await c.openWorkspaceEntryWithReceipt("root", "bad")).toBeUndefined();
  expect(c.getSnapshot().snapshot?.documentId).toBe(a.documentId);
  transport.openWorkspaceDocument = request => Promise.resolve(result(request, null));
  expect(await c.openWorkspaceEntryWithReceipt("root", "cancelled")).toBeUndefined();
  const b = snapshot("late");
  const held = deferred<unknown>();
  let request: DocumentRequest | undefined;
  transport.openWorkspaceDocument = params => { request = params; return held.promise; };
  let valid = true;
  const pending = c.openWorkspaceEntryWithReceipt("root", "late", () => valid);
  await Promise.resolve();
  valid = false;
  held.resolve(result(request!, b));
  expect(await pending).toBeUndefined();
  expect(c.getSnapshot().tabs.map(tab => tab.documentId)).toEqual([a.documentId]);
  expect(released).toContain(b.handle);
  c.dispose();
});

test("workspace receipt is withheld when successful publication is synchronously superseded", async () => {
  const { controller: c, value: a, transport } = setup();
  await c.select();
  const b = snapshot("new");
  transport.openWorkspaceDocument = request => Promise.resolve(result(request, b));
  let switched = false;
  const off = c.subscribe(() => {
    if (!switched && c.getSnapshot().snapshot?.documentId === b.documentId) {
      switched = true; c.activateTab(a.documentId);
    }
  });
  expect(await c.openWorkspaceEntryWithReceipt("root", "node")).toBeUndefined();
  expect(c.getSnapshot().snapshot?.documentId).toBe(a.documentId);
  off(); c.dispose();
});

test("primary layout notifications follow successful changes without activation or input events", async () => {
  const { controller, transport, value: a } = setup();
  await controller.select();
  const b = snapshot("layout-B");
  transport.selectDocument = request => Promise.resolve(result(request, b));
  await controller.select();
  const layout: {handle:string;documentId:string}[] = [];
  let activations = 0;
  const stop = controller.subscribePrimaryTabLayoutChange(target => layout.push(target));
  const stopActivation = controller.subscribeActivation(() => { activations++; });
  expect(controller.setActiveTabPinned(true)).toBe(true);
  expect(controller.setActiveTabPinned(true)).toBe(false);
  expect(controller.setActiveTabPinned(false)).toBe(true);
  expect(controller.moveTab(b.documentId, a.documentId, "before")).toBe(true);
  expect(controller.moveTab(b.documentId, a.documentId, "before")).toBe(false);
  expect(controller.dropTabToEmptyGroup(a.documentId, true)).toBe(true);
  expect(controller.dropTab(b.documentId, a.documentId, "after")).toBe(true);
  expect(controller.dropTabToEmptyGroup(b.documentId, false)).toBe(true);
  expect(controller.toggleSourceMode()).toBe(true);
  expect(layout).toEqual(Array.from({length:7}, () => ({handle:b.handle,documentId:b.documentId})));
  expect(activations).toBe(0);
  const editor = controller.getEditor(b.documentId)!;
  expect(controller.updateEditor(b.documentId, editor.state.update({ changes:{from:0,insert:"draft"} }))).toBe(true);
  expect(layout.length).toBe(7);
  const interaction = controller.registerEditorInteraction(b.documentId, () => false);
  expect(controller.toggleSourceMode()).toBe(false);
  expect(controller.setActiveTabPinned(true)).toBe(false);
  expect(layout.length).toBe(7);
  interaction.release();
  stop();
  expect(controller.toggleSourceMode()).toBe(true);
  expect(layout.length).toBe(7);
  stopActivation();
  controller.dispose();
});

test("reentrant publication and layout listeners cannot emit an obsolete active target", async () => {
  const { controller, transport, value:a } = setup();
  await controller.select();
  const b = snapshot("layout-reentry-B");
  transport.selectDocument = request => Promise.resolve(result(request,b));
  await controller.select();
  const seen: string[] = [];
  const stopLayout = controller.subscribePrimaryTabLayoutChange(target => seen.push(target.documentId));
  let reenter = true;
  const stopState = controller.subscribe(() => {
    if (!reenter) return;
    reenter = false;
    controller.activateTab(a.documentId);
  });
  expect(controller.setActiveTabPinned(true)).toBe(true);
  expect(seen).toEqual([]);
  stopState(); stopLayout();
  const stopFirst = controller.subscribePrimaryTabLayoutChange(() => controller.activateTab(b.documentId));
  controller.subscribePrimaryTabLayoutChange(target => seen.push(target.documentId));
  expect(controller.toggleSourceMode()).toBe(true);
  expect(seen).toEqual([]);
  stopFirst();
  controller.dispose();
});

test("explicit close records only committed nonempty survivors without extra activation", async () => {
  let approve = false;
  const { controller, transport, value: a } = setup(() => Promise.resolve(approve));
  await controller.select();
  const b = snapshot("close-B"), c = snapshot("close-C");
  for (const tab of [b,c]) {
    transport.selectDocument = request => Promise.resolve(result(request,tab));
    await controller.select();
  }
  controller.activateTab(b.documentId);
  const layout: {target:string; tabs:string[]}[] = [];
  const closed: PrimaryTabNonLastClose[] = [];
  controller.subscribePrimaryTabNonLastClose(intent => closed.push(intent));
  let activations = 0;
  controller.subscribePrimaryTabLayoutChange(target => layout.push({target:target.documentId,tabs:controller.getVisualTabs().map(tab=>tab.documentId)}));
  controller.subscribeActivation(() => { activations++; });
  await controller.closeTab(c.documentId);
  expect(layout).toEqual([{target:b.documentId,tabs:[a.documentId,b.documentId]}]);
  expect(closed).toHaveLength(1);
  expect(closed[0]).toMatchObject({ documentId: c.documentId, handle: c.handle });
  await controller.closeTab(c.documentId);
  expect(layout.length).toBe(1);
  const editor = controller.getEditor(b.documentId)!;
  controller.updateEditor(b.documentId, editor.state.update({changes:{from:0,insert:"draft"}}));
  await controller.closeActive();
  expect(controller.isDirty(b.documentId)).toBe(true);
  expect(layout.length).toBe(1);
  expect(closed).toHaveLength(1);
  approve = true;
  await controller.closeActive();
  expect(layout[1]).toEqual({target:a.documentId,tabs:[a.documentId]});
  expect(controller.getEditor(b.documentId)).toBeUndefined();
  expect(closed[1]).toMatchObject({ documentId: b.documentId, handle: b.handle });
  expect(closed.map(intent => intent.current())).toEqual([true, true]);
  expect(activations).toBe(0);
  await controller.closeActive();
  expect(layout.length).toBe(2);
  expect(controller.getSnapshot().snapshot).toBeNull();
  expect(closed).toHaveLength(2);
  controller.dispose();
});

test("standalone removal and clear do not publish explicit-close metadata notifications", async () => {
  const { controller, transport, value:a } = setup();
  const session = crypto.randomUUID();
  transport.removeStandalone = request => Promise.resolve(request.op === "state"
    ? {protocolVersion:1,requestId:request.requestId,status:"state",session,sequence:1}
    : {protocolVersion:1,requestId:request.requestId,status:request.op === "begin" ? "issued" : request.op === "ack" ? "acked" : "committed", operation:{session:request.session,sequence:request.sequence,handle:request.handle}});
  await controller.select();
  const b = snapshot("remove-B");
  transport.selectDocument = request => Promise.resolve(result(request,b));
  await controller.select();
  let notifications = 0;
  controller.subscribePrimaryTabLayoutChange(() => { notifications++; });
  controller.subscribePrimaryTabNonLastClose(() => { notifications++; });
  controller.setStandaloneRemovalEligibility(handle => handle === b.handle);
  await controller.removeStandalone(b.handle);
  expect(controller.getSnapshot().tabs.map(tab=>tab.documentId)).toEqual([a.documentId]);
  expect(notifications).toBe(0);
  await controller.clear();
  expect(controller.getSnapshot().tabs).toEqual([]);
  expect(notifications).toBe(0);
  controller.dispose();
});

test("close publication invalidated by a subscriber cannot notify the former survivor", async () => {
  const { controller, transport, value:a } = setup();
  await controller.select();
  const b = snapshot("reentrant-close-B"), c = snapshot("reentrant-close-C");
  for (const tab of [b,c]) { transport.selectDocument = request => Promise.resolve(result(request,tab)); await controller.select(); }
  let notifications = 0, changed = false;
  const order: string[] = [];
  const closed: PrimaryTabNonLastClose[] = [];
  let survivingAtClose: string[] | undefined;
  controller.subscribePrimaryTabNonLastClose(intent => {
    order.push("close");
    closed.push(intent);
    survivingAtClose = controller.getSnapshot().tabs.map(tab => tab.documentId);
  });
  controller.subscribePrimaryTabLayoutChange(() => { notifications++; });
  controller.subscribe(() => {
    if (!changed && controller.getSnapshot().tabs.length === 2) {
      changed = true;
      order.push("subscriber");
      controller.activateTab(a.documentId);
    }
  });
  await controller.closeActive();
  expect(changed).toBe(true);
  expect(controller.getSnapshot().snapshot?.documentId).toBe(a.documentId);
  expect(notifications).toBe(0);
  expect(order).toEqual(["close", "subscriber"]);
  expect(survivingAtClose).toEqual([a.documentId, b.documentId]);
  expect(closed[0].current()).toBe(true);
  controller.dispose();
});

test("non-last close tickets outlive unrelated activations and closes but never revive after reopen or window discard", async () => {
  const { controller, transport, value: a } = setup();
  const b = snapshot("close-ticket-B"), c = snapshot("close-ticket-C");
  const closed: PrimaryTabNonLastClose[] = [];
  const order: string[] = [];
  const unsubscribe = controller.subscribePrimaryTabNonLastClose(intent => { closed.push(intent); order.push("close"); });
  try {
    await controller.select();
    for (const tab of [b, c]) {
      transport.selectDocument = request => Promise.resolve(result(request, tab));
      await controller.select();
    }
    controller.subscribePrimaryTabLayoutChange(() => order.push("layout"));
    const editor = controller.getEditor(a.documentId)!;
    controller.updateEditor(a.documentId, editor.state.update({ changes: { from: 0, insert: "dirty survivor" } }));
    await controller.closeTab(c.documentId);
    expect(order).toEqual(["close", "layout"]);
    controller.activateTab(a.documentId);
    await controller.closeTab(b.documentId);
    expect(controller.isDirty(a.documentId)).toBe(true);
    expect(closed.map(intent => intent.documentId)).toEqual([c.documentId, b.documentId]);
    expect(closed.map(intent => intent.current())).toEqual([true, true]);

    transport.readDocument = request => Promise.resolve(result(request, c));
    await controller.activate(c);
    expect(controller.getSnapshot().snapshot?.documentId).toBe(c.documentId);
    expect(closed.map(intent => intent.current())).toEqual([false, true]);
    await controller.closeTab(c.documentId);
    expect(closed.map(intent => intent.current())).toEqual([false, true, true]);
    expect(controller.beginWindowDiscard()).toBe(true);
    controller.endDiscard();
    expect(closed.map(intent => intent.current())).toEqual([false, false, false]);
    unsubscribe();
    await controller.activate(c);
    await controller.closeTab(c.documentId);
    expect(closed).toHaveLength(3);
  } finally { controller.dispose(); }
});

test("only a confirmed last close yields an empty ticket that survives discard thaw", async () => {
  let approve = false;
  const { controller, value } = setup(() => Promise.resolve(approve));
  const closes: PrimaryTabLastClose[] = [];
  let activations = 0;
  let layout = 0;
  const unsubscribe = controller.subscribePrimaryTabLastClose(intent => closes.push(intent));
  expect(closes).toHaveLength(0);
  await controller.select();
  controller.subscribeActivation(() => { activations++; });
  controller.subscribePrimaryTabLayoutChange(() => { layout++; });
  const editor = controller.getEditor(value.documentId)!;
  controller.updateEditor(value.documentId, editor.state.update({ changes: { from: 0, insert: "draft" } }));
  await controller.closeActive();
  expect(controller.isDirty(value.documentId)).toBe(true);
  expect(closes).toHaveLength(0);
  approve = true;
  await controller.closeActive();
  expect(controller.getSnapshot().frozen).toBe(false);
  expect(closes).toHaveLength(1);
  expect(closes[0].current()).toBe(true);
  expect(activations).toBe(0);
  expect(layout).toBe(0);
  await controller.closeTab(value.documentId);
  expect(closes).toHaveLength(1);
  await controller.select();
  await controller.clear();
  expect(controller.getSnapshot().tabs).toEqual([]);
  expect(closes[0].current()).toBe(false);
  expect(closes).toHaveLength(1);
  unsubscribe();
  await controller.select();
  await controller.closeActive();
  expect(closes).toHaveLength(1);
  controller.dispose();
});

test("removing the last standalone entry and disposing the window do not notify explicit last close", async () => {
  const { controller, transport, value } = setup();
  const session = crypto.randomUUID();
  transport.removeStandalone = request => Promise.resolve(request.op === "state"
    ? {protocolVersion:1,requestId:request.requestId,status:"state",session,sequence:1}
    : {protocolVersion:1,requestId:request.requestId,status:request.op === "begin" ? "issued" : request.op === "ack" ? "acked" : "committed", operation:{session:request.session,sequence:request.sequence,handle:request.handle}});
  await controller.select();
  let closes = 0;
  controller.subscribePrimaryTabLastClose(() => { closes++; });
  controller.setStandaloneRemovalEligibility(handle => handle === value.handle);
  await controller.removeStandalone(value.handle);
  expect(controller.getSnapshot().tabs).toEqual([]);
  expect(closes).toBe(0);
  await controller.select();
  controller.dispose();
  expect(closes).toBe(0);
});

test("reopening during a last-close publication suppresses the obsolete empty notification", async () => {
  const { controller, value } = setup();
  await controller.select();
  const reopened: Promise<void>[] = [];
  let started = false;
  let closes = 0;
  controller.subscribePrimaryTabLastClose(() => { closes++; });
  controller.subscribe(() => {
    if (started || controller.getSnapshot().tabs.length) return;
    started = true;
    reopened.push(Promise.resolve(controller.select()));
  });
  await controller.closeActive();
  await Promise.all(reopened);
  expect(started).toBe(true);
  expect(controller.getSnapshot().snapshot?.documentId).toBe(value.documentId);
  expect(closes).toBe(0);
  controller.dispose();
});
