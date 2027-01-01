import { undo, redo, undoDepth, redoDepth } from "@codemirror/commands";
import {
  Compartment,
  Transaction,
  type EditorState,
  type StateEffect,
  type Extension,
} from "@codemirror/state";

import { CONTENT_SEARCH_LIMITS } from "../shared/content-search";
import type { DuplicateSource } from "../shared/create-markdown";
import { isDocumentSnapshot } from "../shared/document-snapshot";
import {
  MAX_DOCUMENT_BYTES,
  isWriteCapability,
  type WriteCapability,
  type DocumentErrorCode,
  type DocumentHandleRequest,
  type DocumentRequest,
  type DocumentResponse,
  type DocumentSnapshot,
  type SaveDocumentRequest,
} from "../shared/documents";
import type { FolderRemovalPublication, FolderRemovalDocument } from "../shared/folder-removal";
import { validMainTabCheckpointViewport, type MainTabCheckpointSourceInput, type MainTabCheckpointViewport } from "../shared/main-tab-checkpoint";
import { validStandaloneIndices } from "../shared/main-tab-recovery";
import { READER_SNAPSHOT_MAX_BYTES } from "../shared/reader-snapshot";
import type { BufferReadingSnapshotSource, ReadingSnapshotSource } from "../shared/rpc";
import { validRemovalResponse, type RemovalRequest, type RemovalOperation } from "../shared/standalone-removal";
import type { TrashAffected, TrashPublication } from "../shared/trash-document";
import type { WorkspaceOpenRequest } from "../shared/workspace";

import type {
  ContentSearchCapture,
  ContentSearchDocument,
} from "./content-search";
import {
  contentSearchEditorRange,
  type ContentSearchLocation,
} from "./content-search-location";
import { createDocumentObservation } from "./document-observation";
import { editingImageField, editingImagesEffect } from "./editing-images";
import {
  editorFaultSession,
  type EditorFaultSession,
  type EditorFaultKind,
} from "./editor-fault";
import type { EditorFoldKind } from "./editor-fold-state";
import {
  getEditorMode,
  switchEditorMode,
  isSafeSource,
  safeSourceEffects,
  restartParserForFaultTest,
  pauseEditorParser,
  resumeEditorParser,
  getSourceWrapping,
  sourceWrappingEffect,
} from "./editor-mode";
import { fenceLineNumbers } from "./fence-line-numbers";
import type { HeadingAction } from "./heading-folding";
import { MARKDOWN_DERIVED_TOTAL_BUDGET } from "./markdown-cache-cost";
import { measureMarkdownTrees } from "./markdown-tree-inventory";
import { hasPublishedParse, parserCostChanged, trimLabParsers, type ParserDecisions, type TrimTrigger } from "./parser-retention-lab";
import { createRawEditorState, editorOffset, rawText, sourceSearchPresentation } from "./raw-buffer";
import { incrementalSave } from "./save-channel";
import type { createSharedEditingImageBudget } from "./shared-editing-image-budget";
import { sourceHighlightLab, type SourceHighlightSample } from "./source-highlighting";
import { createSearchStore } from "./source-search-store";

export interface DocumentTransport {
  removeStandalone?(request: RemovalRequest): Promise<unknown>;
  observeDocument?(request: import("../shared/document-observation").ObservationRequest): Promise<unknown>;
  openWorkspaceDocument?(request: WorkspaceOpenRequest): Promise<unknown>;
  checkDocumentWriteCapability?(
    request: DocumentHandleRequest
  ): Promise<unknown>;
  saveDocument?(request: SaveDocumentRequest): Promise<unknown>;
  waitForDocumentSaves?(request: DocumentRequest): Promise<unknown>;
  cancelDocument(request: DocumentRequest): Promise<unknown>;
  selectDocument(request: DocumentRequest): Promise<unknown>;
  revealDocument?(request: DocumentHandleRequest): Promise<unknown>;
  openDefaultDocument?(request: DocumentHandleRequest): Promise<unknown>;
  readDocument(request: DocumentHandleRequest): Promise<unknown>;
  releaseDocument(request: DocumentHandleRequest): Promise<unknown>;
}

export interface DocumentViewport {
  from: number;
  offset: number;
  ratio: number;
  revision: number;
}
interface ViewportMeasurement {
  geometry: DocumentViewport;
  incarnation: EditorFaultSession;
  baseline?: Pick<DocumentSnapshot, "handle" | "hash" | "revision">;
  moved: boolean;
}
interface RecoveredViewport {
  position?: MainTabCheckpointViewport;
  readonly documentId: string;
  readonly handle: string;
  readonly revision: number;
  readonly hash: string;
}

/** Historical offsets are raw UTF-16. Split CRLF and surrogate pairs have no usable anchor. */
export function recoveredViewportEditorOffset(raw: string, from: number): number | undefined {
  if (!Number.isSafeInteger(from) || from < 0 || from > raw.length) return;
  const before = raw.charCodeAt(from - 1), after = raw.charCodeAt(from);
  if ((before === 13 && after === 10) ||
    (before >= 0xd800 && before <= 0xdbff && after >= 0xdc00 && after <= 0xdfff)) return;
  return editorOffset(raw, from);
}

export interface DocumentViewState {
  folderRemovalPending?: "confirming" | "ack";
  removalPending?: "confirming" | "ack";
  entries: DocumentEntry[];
  tabs: DocumentSnapshot[];
  snapshot: DocumentSnapshot | null;
  busy: boolean;
  error: string | null;
  stale: boolean;
  elapsedMs: number | null;
  frozen: boolean;
}
export interface DocumentOpenReceipt {
  documentId: string;
  handle: string;
  kind: "opened" | "reused";
}

export interface PrimaryTabLastClose {
  readonly documentId: string;
  readonly handle: string;
  current(): boolean;
}
export type PrimaryTabNonLastClose = PrimaryTabLastClose;

export type DocumentEntry = Pick<
  DocumentSnapshot,
  | "handle"
  | "documentId"
  | "fileName"
  | "locationId"
  | "displayPath"
  | "explicitStandalone"
  | "writeCapability"
>;
interface RecoveredPrimaryTab {
  snapshot: DocumentSnapshot;
  mode: "editing" | "source";
  pinned: boolean;
  viewport?: MainTabCheckpointViewport;
}
function documentEntry({ handle, documentId, fileName, locationId, displayPath, explicitStandalone, writeCapability }: DocumentSnapshot): DocumentEntry {
  return { handle, documentId, fileName, locationId, displayPath, explicitStandalone, writeCapability };
}
export interface SaveViewStatus {
  status: "saved" | "dirty" | "saving" | "failed" | "uncertain";
  message?: string;
}
export const CLEAN_PRIMARY_TAB_CAPTURE_LIMIT = 64;
export type CleanPrimaryTabCapture =
  | { ok: false; reason: "limit" | "unavailable" }
  | {
      ok: true;
      readonly tabs: readonly Readonly<MainTabCheckpointSourceInput>[];
      readonly activeIndex: number | null;
      confirmViewportResets?(): void;
      current(): boolean;
    };
const locationKey = (snapshot: DocumentEntry) =>
  snapshot.locationId ?? snapshot.documentId;
export const sameRetainedIdentity = (entry: DocumentEntry, peer: DocumentEntry) =>
  typeof entry.explicitStandalone === "boolean" &&
  peer.explicitStandalone === entry.explicitStandalone &&
  peer.handle === entry.handle &&
  peer.documentId === entry.documentId &&
  peer.locationId === entry.locationId &&
  peer.fileName === entry.fileName &&
  peer.displayPath === entry.displayPath;
const sharesDocumentLocation = (entry: DocumentEntry, peer: DocumentEntry) =>
  peer.handle === entry.handle ||
  peer.documentId === entry.documentId ||
  locationKey(peer) === locationKey(entry) ||
  (!!entry.displayPath && peer.displayPath === entry.displayPath);

const ERROR_TEXT: Record<DocumentErrorCode, string> = {
  CANCELLED: "文档请求已取消。",
  MIRROR_MISMATCH:
    "内存镜像版本失配，保存未完成；当前编辑内容已保留。请重试保存。",
  READ_ONLY: "当前文档不可写，内存修改已保留。请检查文件和父目录权限。",
  CONFLICT: "磁盘内容已被外部修改，未覆盖。请保留内存内容并重新核对文件。",
  SAVE_FAILED: "保存失败，内存修改已保留，请检查文件权限后重试。",
  SAVE_UNCERTAIN:
    "保存结果未确认，内存修改已保留。请重新读取或重新打开核对，不要盲目重复保存。",
  UNSUPPORTED_SAVE: "当前文件或文件系统不支持安全保存，内存修改已保留。",
  INVALID_REQUEST: "文档请求无效，请重试。",
  INVALID_HANDLE: "读取授权已失效，请重新选择文件。",
  UNSUPPORTED_FILE: "请选择普通的 .md 或 .markdown 文件。",
  TOO_LARGE: "文件超过本轮验证入口的 1 MiB 限制，未读取或截断内容。",
  INVALID_UTF8:
    "文件不是有效的 UTF-8 文本。请先使用外部工具转换为 UTF-8 后重新打开；本 App 不会自动转换或修改文件。",
  FILE_CHANGED: "文件已被替换或读取期间发生变化，请重新选择文件。",
  READ_FAILED: "无法读取文件，请检查文件是否存在及读取权限。",
  BUSY: "文件选择器正在使用中，请稍后重试。",
};

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function encodeReadingBuffer(raw: string, snapshot: DocumentSnapshot): BufferReadingSnapshotSource | undefined {
  const bytes = new TextEncoder().encode(raw);
  if (bytes.length > READER_SNAPSHOT_MAX_BYTES ||
      new TextDecoder("utf-8", { fatal: true, ignoreBOM: true }).decode(bytes) !== raw)
    return undefined;
  let binary = "";
  for (let start = 0; start < bytes.length; start += 8192)
    binary += String.fromCharCode(...bytes.subarray(start, start + 8192));
  return { kind: "buffer", data: btoa(binary), ...(raw.includes("![") ? { source: savedReadingSource(snapshot) } : {}) };
}

const savedReadingSource = (snapshot: DocumentSnapshot): ReadingSnapshotSource => ({
  handle: snapshot.handle,
  documentId: snapshot.documentId,
  expectedRevision: snapshot.revision,
  expectedHash: snapshot.hash,
});

/** Validate the trust boundary in both directions, not just TS call sites. */
export function isDocumentResponse(
  value: unknown,
  requestId: string
): value is DocumentResponse {
  if (
    !record(value) ||
    value.protocolVersion !== 1 ||
    value.requestId !== requestId
  )
    return false;
  if (value.ok === false)
    return (
      typeof value.error === "string" &&
      Object.prototype.hasOwnProperty.call(ERROR_TEXT, value.error)
    );
  if (value.ok !== true) return false;
  return value.snapshot === null || isDocumentSnapshot(value.snapshot);
}

/** Small external store keeps request ordering independently testable from React. */
export function createDocumentController(
  transport: DocumentTransport,
  confirmDiscard: (message: string) => Promise<boolean> = () =>
    Promise.resolve(false),
  capabilityTimeoutMs = 5000,
  onTiming?: (phase: "stateCreateMs", ms: number) => void,
  options: {
    activeDocumentInputOnly?: boolean;
    parserRetentionLabBytes?: number;
    sourceHighlightLab?: SourceHighlightSample;
    fenceHighlighting?: Extension;
    imageBudgetLab?: Pick<ReturnType<typeof createSharedEditingImageBudget>, "remainingLiveBytes" | "onGrowth">;
    parserDecisions?: ParserDecisions;
    parserGraceLab?: boolean | "multi";
  } = {}
) {
  const activeDocumentInputOnly = options.activeDocumentInputOnly === true;
  let showFenceNumbers = false;
  const numbering = new Compartment();
  const highlightExtensions = () => [
    numbering.of(fenceLineNumbers.of(showFenceNumbers)),
    options.sourceHighlightLab ? sourceHighlightLab.of(options.sourceHighlightLab) : [],
    options.fenceHighlighting ?? [],
  ];
  const labBytes = options.parserRetentionLabBytes ?? 0;
  // Retention is opt-in. A single view can keep the ordinary controller's
  // background write contract without registering any visible split views.
  const retainInLab = Number.isSafeInteger(labBytes) &&
    labBytes > 0 && labBytes <= MARKDOWN_DERIVED_TOTAL_BUDGET;
  const images = retainInLab ? options.imageBudgetLab : undefined;
  let state: DocumentViewState = {
    entries: [],
    tabs: [],
    snapshot: null,
    busy: false,
    error: null,
    stale: false,
    elapsedMs: null,
    frozen: false,
  };
  const pinnedTabs = new Set<string>();
  // Tokens do not retain snapshots or bodies. Selection-only editor transactions
  // leave the view state untouched; published changes always get another token.
  const primaryCaptureTokens = new WeakMap<DocumentViewState, object>();
  let visualOrder: string[] | undefined;
  function getVisualTabs(): readonly DocumentSnapshot[] {
    let ordered: readonly DocumentSnapshot[] = state.tabs;
    if (visualOrder) {
      const byId = new Map(state.tabs.map(tab => [tab.documentId, tab]));
      ordered = visualOrder.map(id => byId.get(id)!).filter(Boolean);
    }
    if (!pinnedTabs.size) return ordered;
    const pinned: DocumentSnapshot[] = [];
    const unpinned: DocumentSnapshot[] = [];
    for (const tab of ordered) {
      (pinnedTabs.has(tab.documentId) ? pinned : unpinned).push(tab);
    }
    return [...pinned, ...unpinned];
  }
  function prunePinnedTabs(tabs: readonly DocumentSnapshot[]) {
    const liveIds = new Set(tabs.map(tab => tab.documentId));
    if (visualOrder) {
      visualOrder = visualOrder.filter(id => liveIds.has(id));
      const orderedIds = new Set(visualOrder);
      for (const id of liveIds) if (!orderedIds.has(id)) visualOrder.push(id);
      if (!visualOrder.length) visualOrder = undefined;
    }
    for (const id of pinnedTabs) {
      if (!liveIds.has(id)) pinnedTabs.delete(id);
    }
  }
  let generation = 0;
  // Advance only on a confirmed empty picker result. Never rewind generation:
  // outstanding search, editor and recovery operations still need to expire.
  let recoveryGeneration = 0;
  let startupPicker: DocumentRequest | undefined;
  let pending: DocumentRequest | null = null;
  let removalGate = false;
  let folderRemovalGate = false;
  let duplicateGate: { source: DuplicateSource; cancelled: boolean } | null = null;
  let creationGate: { token: string; cancelled: boolean } | null = null;
  interface TrashGate { token: string; cancelled: boolean; captured: { handle: string; documentId: string; revision: number; hash: string; editor: EditorState | undefined; buffer: number | undefined; dirty: boolean }[] }
  let trashGate: TrashGate | null = null;
  const trashUncertain = new Set<string>();
  let discardActive = false;
  let removalEligible: (handle: string) => boolean = () => false;
  let removal: { entry: DocumentEntry; phase: "state" | "begin" | "commit" | "query" | "ack"; operation?: RemovalOperation; finalError: string | null } | null = null;
  let removalRunning = false;
  const staleDocuments = new Set<string>();
  const scrollPositions = new Map<string, number>();
  const scrollSnapshots = new Map<
    string,
    {
      doc: EditorState["doc"];
      effect: StateEffect<unknown>;
    }
  >();
  let editors = new Map<string, { state: EditorState; revision: number }>();
  const visibleImageViews = new Map<string, { incarnation: EditorFaultSession }>();
  function hasVisibleView(id: string, editor: EditorState) {
    return visibleImageViews.get(id)?.incarnation === editor.field(editorFaultSession);
  }
  function setViewResources(id: string, mode: "resume" | "pause" | "detach" | "retain") {
    const editor = editors.get(id);
    if (!editor) return;
    const effects = mode === "resume" ? [resumeEditorParser(editor.state)] : [
      ...(mode === "pause" ? pauseEditorParser(true) : []),
      ...(editor.state.field(editingImageField, false)?.base.size
        ? [editingImagesEffect.of({ reset: true, items: [] })]
        : []),
    ];
    // Invalidate transactions from the old view even when no image is present.
    if (effects.length || mode === "retain") editors.set(id, {
      ...editor,
      state: editor.state.update({ effects, annotations: Transaction.addToHistory.of(false) }).state,
    });
  }
  const search = createSearchStore(id=>editors.has(id) && !metadataDisposed);
  const reading = new Set<string>();
  const sourceReturn = new Map<string, "editing" | "reading">();
  const viewports = new Map<string, ViewportMeasurement>();
  const scrolledSessions = new WeakSet<EditorFaultSession>();
  const recoveredViewports = new WeakMap<EditorFaultSession, RecoveredViewport>();
  const viewportResets = new Map<string, { reopened: boolean }>();
  function pruneViewportResets(entries: readonly DocumentEntry[]) {
    if (!viewportResets.size) return;
    const retained = new Set(entries.map(entry => entry.documentId));
    for (const id of viewportResets.keys()) if (!retained.has(id)) viewportResets.delete(id);
  }
  const editorDispatchers = new Map<string, { incarnation: EditorFaultSession; dispatch(transaction: Transaction): void }>();
  let dispatchAttempt: { documentId: string; transaction: Transaction; applied: boolean } | undefined;
  const dispatchEditor = (documentId: string, transaction: Transaction): boolean => {
    const editor = editors.get(documentId);
    if (metadataDisposed || state.snapshot?.documentId !== documentId || editor?.state !== transaction.startState) return false;
    const owner = editorDispatchers.get(documentId);
    if (!owner) return controller.updateEditor(documentId, transaction);
    if (owner.incarnation !== editor.state.field(editorFaultSession)) return false;
    const previousAttempt = dispatchAttempt;
    const attempt = { documentId, transaction, applied: false };
    dispatchAttempt = attempt;
    try {
      owner.dispatch(transaction);
      return attempt.applied;
    } catch (error) {
      if (attempt.applied) return true; // Never retry a transaction already accepted.
      throw error;
    } finally { dispatchAttempt = previousAttempt; }
  };
  const scrollCaptures = new Map<string, {
    savePosition(expectedState: EditorState, offset: number, userMovement?: boolean): void;
    captureSnapshot(): StateEffect<unknown> | undefined;
    release(): void;
  }>();
  const viewportCaptures = new Map<string, { capture(): void; release(): void }>();
  const captureCurrentViewport = () => {
    const id = state.snapshot?.documentId;
    if (id) viewportCaptures.get(id)?.capture();
  };
  const transfers = new Map<
    string,
    { mode: "patch" | "resync"; payloadBytes: number }
  >();
  const capabilityChecks = new Map<
    string,
    { invalidated: boolean; expired: boolean; settled: Promise<boolean> }
  >();
  const capabilityLifetimes = new Map<string, object>();
  const canWrite = (documentId: string) =>
    state.tabs.find((tab) => tab.documentId === documentId)?.writeCapability
      .writable === true;
  function applyCapability(handle: string, capability: WriteCapability) {
    const current = state.entries.find((entry) => entry.handle === handle);
    if (
      !current ||
      (current.writeCapability.writable === capability.writable &&
        current.writeCapability.reason === capability.reason)
    )
      return;
    publish({
      ...state,
      entries: state.entries.map((entry) =>
        entry.handle === handle
          ? { ...entry, writeCapability: capability }
          : entry
      ),
      tabs: state.tabs.map((tab) =>
        tab.handle === handle ? { ...tab, writeCapability: capability } : tab
      ),
      snapshot:
        state.snapshot?.handle === handle
          ? { ...state.snapshot, writeCapability: capability }
          : state.snapshot,
    });
  }
  async function refreshWriteCapability(
    handle = state.snapshot?.handle,
    invalidate = false
  ) {
    if (
      !handle ||
      !transport.checkDocumentWriteCapability ||
      !state.entries.some((entry) => entry.handle === handle)
    )
      return;
    if (invalidate)
      applyCapability(handle, { writable: false, reason: "unavailable" });
    const running = capabilityChecks.get(handle);
    if (running) {
      running.invalidated ||= invalidate;
      return;
    }
    let finish!: (compatible: boolean) => void;
    const settled = new Promise<boolean>(resolve => { finish = resolve; });
    let compatible = false;
    const token = { invalidated: false, expired: false, settled };
    const lifetime = capabilityLifetimes.get(handle);
    primaryCaptureTokens.delete(state);
    capabilityChecks.set(handle, token);
    const params = { ...request(), handle };
    const deadline = setTimeout(() => {
      token.invalidated = true;
      token.expired = true;
      finish(false);
      if (capabilityChecks.get(handle) === token)
        capabilityChecks.delete(handle);
      if (capabilityLifetimes.get(handle) === lifetime)
        applyCapability(handle, { writable: false, reason: "unavailable" });
    }, capabilityTimeoutMs);
    try {
      const response = await transport.checkDocumentWriteCapability(params);
      if (token.invalidated || capabilityLifetimes.get(handle) !== lifetime)
        return;
      if (
        !record(response) ||
        Object.keys(response).length !== 4 ||
        response.protocolVersion !== 1 ||
        response.requestId !== params.requestId ||
        response.handle !== handle ||
        !isWriteCapability(response.capability)
      )
        throw Error("invalid capability response");
      applyCapability(handle, response.capability);
      compatible = response.capability.reason === "writable" || response.capability.reason === "readonly";
    } catch {
      if (!token.expired && capabilityLifetimes.get(handle) === lifetime)
        applyCapability(handle, { writable: false, reason: "unavailable" });
    } finally {
      clearTimeout(deadline);
      if (capabilityChecks.get(handle) === token) {
        capabilityChecks.delete(handle);
        if (token.invalidated && !token.expired)
          void refreshWriteCapability(handle);
      }
      finish(compatible && !token.invalidated && !token.expired &&
        capabilityLifetimes.get(handle) === lifetime);
    }
  }
  const saving = new Map<string, Promise<void>>();
  const saveResults = new Map<
    string,
    { status: "saved" | "failed" | "uncertain"; message?: string }
  >();
  const uncertain = new Set<string>();
  // A rejected/expired RPC does not prove the backend write has stopped.
  let saveDrainRequired = false;
  let metadataEpoch = 0;
  let metadataDisposed = false;
  let windowDiscardEpoch = 0;
  const waitForSaves = async () => {
    await Promise.all([...saving.values()]);
    if (!saveDrainRequired) return;
    const params = request();
    const response = await transport.waitForDocumentSaves?.(params);
    if (
      !record(response) ||
      Object.keys(response).length !== 3 ||
      response.protocolVersion !== 1 ||
      response.requestId !== params.requestId ||
      response.settled !== true
    )
      throw new Error("Save settlement unconfirmed");
    saveDrainRequired = false;
  };
  const interactions = new Map<string, { incarnation: EditorFaultSession; check(): boolean }>();
  let checkingInteraction = false;
  const canLeaveEditor = (): boolean => {
    const id = state.snapshot?.documentId;
    const owner = id ? interactions.get(id) : undefined;
    if (!id || !owner || editors.get(id)?.state.field(editorFaultSession) !== owner.incarnation) return true;
    if (checkingInteraction) return false;
    checkingInteraction = true;
    try {
      const allowed = owner.check();
      return allowed === true && !metadataDisposed && state.snapshot?.documentId === id &&
        interactions.get(id) === owner && editors.get(id)?.state.field(editorFaultSession) === owner.incarnation;
    } catch {
      return false;
    } finally {
      checkingInteraction = false;
    }
  };
  interface QuickFocusTarget { ready(): boolean; focus(): void }
  interface ContentSearchTarget {
    ready(): boolean;
    select(range: { from: number; to: number }, state: EditorState): boolean;
  }
  const quickFocusTargets = new Map<string, { incarnation: EditorFaultSession; target: QuickFocusTarget }>();
  const contentSearchTargets = new Map<string, { incarnation: EditorFaultSession; target: ContentSearchTarget }>();
  const locationOwnerCurrent = (id: string, incarnation: EditorFaultSession) =>
    !metadataDisposed && state.snapshot?.documentId === id && editors.get(id)?.state.field(editorFaultSession) === incarnation;
  let focusingQuickDocument = false;
  const quickFocusListeners = new Set<() => void>();
  let preserveSearchFocus: { documentId: string; handle: string } | undefined;
  let tryContentSearchLocation: (() => void) | undefined;
  let cancelContentSearchLocation: (() => void) | undefined;
  let contentSearchPreparation = 0;
  const activationListeners = new Set<(target: { handle: string; documentId: string }) => void>();
  const primaryTabLayoutListeners = new Set<(target: { handle: string; documentId: string }) => void>();
  const primaryTabViewportListeners = new Set<(target: { handle: string; documentId: string }) => void>();
  const primaryTabLastCloseListeners = new Set<(intent: PrimaryTabLastClose) => void>();
  const primaryTabNonLastCloseListeners = new Set<(intent: PrimaryTabNonLastClose) => void>();
  const preparePrimaryTabLayoutNotification = (expected = state) => {
    const target = expected.snapshot;
    const incarnation = target && editors.get(target.documentId)?.state.field(editorFaultSession);
    return () => {
      if (!target || !incarnation) return;
      for (const listener of primaryTabLayoutListeners) {
        if (metadataDisposed || state !== expected || state.snapshot !== target ||
            editors.get(target.documentId)?.state.field(editorFaultSession) !== incarnation) return;
        try { listener({ handle: target.handle, documentId: target.documentId }); }
        catch { /* Optional metadata observation cannot interrupt document operations. */ }
      }
    };
  };
  const recordActivation = (target: { handle: string; documentId: string }) => {
    for (const listener of activationListeners) {
      try { listener({ handle: target.handle, documentId: target.documentId }); }
      catch { console.warn("document-mru-activation-unavailable"); }
    }
  };
  // Fault ownership outlives EditorView (reading has no view). Only faults enter
  // this pending set; ordinary edits neither scan tabs nor schedule recovery.
  const faultOwners = new Map<
    string,
    { session: EditorFaultSession; notify: () => void }
  >();
  const pendingFaults = new Set<string>();
  let recoveryQueued = false;
  function scheduleFaultRecovery() {
    if (metadataDisposed || recoveryQueued || !pendingFaults.size) return;
    recoveryQueued = true;
    queueMicrotask(() => {
      recoveryQueued = false;
      if (metadataDisposed) return;
      for (const id of [...pendingFaults]) {
        const owner = faultOwners.get(id);
        const editor = editors.get(id);
        if (!owner || editor?.state.field(editorFaultSession) !== owner.session) {
          pendingFaults.delete(id);
          continue;
        }
        if (!owner.session.recoveryFailed && !isSafeSource(editor.state))
          controller.enterSafeSource(id, owner.session);
        if (owner.session.recoveryFailed || controller.isSafeSource(id))
          pendingFaults.delete(id);
      }
      // A blocked attempt waits for an explicit unblock event, never itself.
    });
  }
  function releaseFaultOwner(id: string) {
    const owner = faultOwners.get(id);
    if (owner && owner.session.notify === owner.notify)
      owner.session.notify = undefined;
    faultOwners.delete(id);
    pendingFaults.delete(id);
  }
  function bindFaultOwner(id: string) {
    releaseFaultOwner(id);
    const session = editors.get(id)!.state.field(editorFaultSession);
    let announced = false;
    const notify = () => {
      if (
        metadataDisposed ||
        faultOwners.get(id)?.notify !== notify ||
        editors.get(id)?.state.field(editorFaultSession) !== session ||
        !session.fault || session.recoveryFailed || controller.isSafeSource(id)
      ) return;
      pendingFaults.add(id);
      if (!announced) {
        announced = true;
        publish({ ...state });
      }
      scheduleFaultRecovery();
    };
    faultOwners.set(id, { session, notify });
    session.notify = notify;
    if (session.fault) queueMicrotask(notify);
  }
  let sourceWrapping = true;
  let editorInputBlocked = false;
  function isDirty(documentId: string) {
    const editor = editors.get(documentId);
    const baseline = state.tabs.find((tab) => tab.documentId === documentId);
    return (
      !!editor &&
      !!baseline &&
      (uncertain.has(documentId) ||
        editor.state.field(rawText) !== baseline.text)
    );
  }
  const observation = createDocumentObservation(transport.observeDocument ? request => transport.observeDocument!(request) : undefined, () => publish({ ...state }));
  let checkContentSearch: (() => boolean) | undefined;
  function searchDocumentStatus(
    tab: DocumentSnapshot,
    editor: { state: EditorState; revision: number } | undefined
  ): ContentSearchDocument["status"] {
    const id = tab.documentId;
    const observed = observation.status(id);
    if (
      !editor ||
      editor.state.field(editorFaultSession).fault ||
      staleDocuments.has(id) ||
      observation.atRisk(id) ||
      (observed && observed !== "unchanged") ||
      saving.has(id) ||
      uncertain.has(id) ||
      trashUncertain.has(id) ||
      saveResults.get(id)?.status === "failed" ||
      saveResults.get(id)?.status === "uncertain"
    )
      return "risky";
    return editor.state.field(rawText) === tab.text ? "clean" : "dirty";
  }
  function independentReadingCandidate() {
    const snapshot = state.snapshot;
    if (!snapshot || metadataDisposed || state.frozen || state.busy || state.stale ||
        editorInputBlocked || !canLeaveEditor()) return undefined;
    const editor = editors.get(snapshot.documentId);
    if (!editor) return undefined;
    const status = searchDocumentStatus(snapshot, editor);
    if (status === "clean" && snapshot.byteLength <= READER_SNAPSHOT_MAX_BYTES)
      return { kind: "saved", snapshot, editor } as const;
    if (status === "dirty" && !reading.has(snapshot.documentId) && !isSafeSource(editor.state)) {
      const raw = editor.state.field(rawText);
      if (raw.length <= READER_SNAPSHOT_MAX_BYTES)
        return { kind: "buffer", snapshot, editor, raw } as const;
    }
    return undefined;
  }
  function captureCleanPrimaryTabs(includeViewport = false): CleanPrimaryTabCapture {
    const eligibleEditor = (tab: DocumentSnapshot) => {
      const editor = editors.get(tab.documentId);
      return editor && !capabilityChecks.has(tab.handle) &&
        (tab.writeCapability.reason === "writable" || tab.writeCapability.reason === "readonly") &&
        !reading.has(tab.documentId) && !isSafeSource(editor.state) &&
        searchDocumentStatus(tab, editor) === "clean" ? editor : undefined;
    };
    const eligible = () =>
      !metadataDisposed && !state.busy && !state.frozen && !state.stale &&
      !state.removalPending && !state.folderRemovalPending &&
      !editorInputBlocked && canLeaveEditor();
    if (!eligible()) return { ok: false, reason: "unavailable" };
    if (state.tabs.length > CLEAN_PRIMARY_TAB_CAPTURE_LIMIT)
      return { ok: false, reason: "limit" };
    const tabs: Extract<CleanPrimaryTabCapture, { ok: true }>["tabs"][number][] = [];
    const capturedViewports: { documentId: string; measurement: ViewportMeasurement }[] = [];
    const capturedResets: [string, object][] = [];
    const visualTabs = getVisualTabs();
    if (visualTabs.length !== state.tabs.length)
      return { ok: false, reason: "unavailable" };
    for (const tab of visualTabs) {
      const editor = eligibleEditor(tab);
      if (!editor)
        return { ok: false, reason: "unavailable" };
      const measurement = includeViewport ? viewports.get(tab.documentId) : undefined;
      const reset = includeViewport ? viewportResets.get(tab.documentId) : undefined;
      if (reset) capturedResets.push([tab.documentId, reset]);
      const baseline = measurement?.baseline;
      let viewport;
      if (measurement?.moved && baseline?.handle === tab.handle && baseline.hash === tab.hash &&
          baseline.revision === tab.revision && measurement.geometry.revision === editor.revision &&
          measurement.incarnation === editor.state.field(editorFaultSession)) {
        const { from, offset, ratio } = measurement.geometry;
        const candidate = { from, offset, ratio };
        if (validMainTabCheckpointViewport(candidate)) {
          viewport = candidate;
          capturedViewports.push({ documentId: tab.documentId, measurement });
        }
      }
      tabs.push({ handle: tab.handle, documentId: tab.documentId,
        revision: tab.revision, hash: tab.hash,
        pinned: pinnedTabs.has(tab.documentId), mode: getEditorMode(editor.state),
        ...(viewport ? { viewport } : {}), ...(reset ? { resetViewport: true } : {}) });
    }
    const activeIndex = state.snapshot
      ? tabs.findIndex(tab => tab.documentId === state.snapshot!.documentId)
      : null;
    if (activeIndex === -1 || (tabs.length > 0 && activeIndex === null))
      return { ok: false, reason: "unavailable" };
    let token = primaryCaptureTokens.get(state);
    if (!token) { token = {}; primaryCaptureTokens.set(state, token); }
    const activation = generation;
    let valid = true;
    return { ok: true, tabs, activeIndex,
      ...(capturedResets.length ? { confirmViewportResets() {
        for (const [id, reset] of capturedResets) if (viewportResets.get(id) === reset) viewportResets.delete(id);
      } } : {}), current() {
      valid = valid && primaryCaptureTokens.get(state) === token &&
        generation === activation && eligible() &&
        capturedViewports.every(({ documentId, measurement }) => viewports.get(documentId) === measurement) &&
        capturedResets.every(([id, reset]) => viewportResets.get(id) === reset) &&
        // Fault bits change before their queued view publication. Check only at
        // explicit receipt validation, bounded by this capture's 64-tab limit.
        state.tabs.every(tab => !editors.get(tab.documentId)?.state.field(editorFaultSession).fault);
      return valid;
    } };
  }
  function captureContentSearch(): ContentSearchCapture {
    checkContentSearch = undefined;
    if (metadataDisposed || state.busy || state.frozen || editorInputBlocked)
      return { ok: false, reason: "incomplete" };
    if (state.tabs.length > CONTENT_SEARCH_LIMITS.openHandles)
      return { ok: false, reason: "limit" };
    const captured = state.tabs.map((tab) => {
      const editor = editors.get(tab.documentId);
      const version = {
        handle: tab.handle,
        documentId: tab.documentId,
        revision: tab.revision,
        hash: tab.hash,
        bufferRevision: editor?.revision,
        incarnation: editor?.state.field(editorFaultSession),
      };
      const status = searchDocumentStatus(tab, editor);
      const document: ContentSearchDocument =
        status === "dirty" && editor
          ? { ...version, status, raw: editor.state.field(rawText) }
          : { ...version, status: status === "dirty" ? "risky" : status };
      return document;
    });
    // The registered check is consumed at the first relevant publication, even
    // when an undo or refresh restores the previous values before the RPC ends.
    const current = () => {
      if (checkContentSearch !== current) return false;
      const valid =
        !metadataDisposed &&
        !state.busy &&
        !state.frozen &&
        !editorInputBlocked &&
        state.tabs.length === captured.length &&
        captured.every((document, index) => {
          const tab = state.tabs[index];
          const editor = editors.get(tab.documentId);
          return (
            tab.handle === document.handle &&
            tab.documentId === document.documentId &&
            tab.revision === document.revision &&
            tab.hash === document.hash &&
            editor?.revision === document.bufferRevision &&
            editor?.state.field(editorFaultSession) === document.incarnation &&
            searchDocumentStatus(tab, editor) === document.status
          );
        });
      if (!valid) checkContentSearch = undefined;
      return valid;
    };
    checkContentSearch = current;
    return { ok: true, documents: captured, current };
  }
  function contentSearchLocationValid(
    snapshot: DocumentSnapshot,
    location: ContentSearchLocation
  ) {
    const editor = editors.get(snapshot.documentId);
    const version = location.version;
    if (
      metadataDisposed ||
      state.busy ||
      state.frozen ||
      editorInputBlocked ||
      saving.size ||
      !canLeaveEditor() ||
      !editor ||
      isSafeSource(editor.state) ||
      reading.has(snapshot.documentId) ||
      snapshot.hash !== location.diskHash ||
      searchDocumentStatus(snapshot, editor) !==
        (location.source === "disk" ? "clean" : "dirty")
    )
      return false;
    return version
      ? version.handle === snapshot.handle &&
          version.documentId === snapshot.documentId &&
          version.revision === snapshot.revision &&
          version.hash === snapshot.hash &&
          version.bufferRevision === editor.revision &&
          version.incarnation === editor.state.field(editorFaultSession)
      : location.source === "disk";
  }
  function locateContentSearch(
    snapshot: DocumentSnapshot,
    location: ContentSearchLocation,
    current: () => boolean,
    activation: number
  ) {
    cancelContentSearchLocation?.();
    const editor = editors.get(snapshot.documentId);
    const revision = editor?.revision;
    const incarnation = editor?.state.field(editorFaultSession);
    return new Promise<boolean>((resolve) => {
      const detach = () => {
        clearTimeout(timeout);
        if (tryContentSearchLocation === schedule) {
          tryContentSearchLocation = undefined;
          cancelContentSearchLocation = undefined;
        }
      };
      const finish = (accepted: boolean) => {
        detach();
        resolve(accepted);
      };
      const eligible = () => {
        const editor = editors.get(snapshot.documentId);
        return current() &&
          generation === activation &&
          state.snapshot === snapshot &&
          editor &&
          editor.revision === revision &&
          editor.state.field(editorFaultSession) === incarnation &&
          contentSearchLocationValid(snapshot, location)
          ? editor : undefined;
      };
      const attempt = () => {
        if (tryContentSearchLocation !== schedule) return;
        const editor = eligible();
        if (tryContentSearchLocation !== schedule) return;
        if (!editor) {
          finish(false);
          return;
        }
        const owner = contentSearchTargets.get(snapshot.documentId);
        if (!owner || !locationOwnerCurrent(snapshot.documentId, owner.incarnation)) return;
        let ready: boolean;
        try { ready = owner.target.ready(); } catch { finish(false); return; }
        if (tryContentSearchLocation !== schedule) return;
        const stillEligible = eligible();
        if (tryContentSearchLocation !== schedule) return;
        if (stillEligible !== editor || contentSearchTargets.get(snapshot.documentId) !== owner ||
            !locationOwnerCurrent(snapshot.documentId, owner.incarnation)) { finish(false); return; }
        if (!ready) return;
        const range = contentSearchEditorRange(editor.state, location);
        detach();
        try {
          resolve(!!range && owner.target.select(range, editor.state));
        } catch {
          resolve(false);
        }
      };
      const schedule = () => {
        // A transient invalidation must consume the ticket before it can recover.
        if (!eligible()) finish(false);
        // View registration and restoration can run during a CodeMirror update.
        else queueMicrotask(attempt);
      };
      const timeout = setTimeout(() => finish(false), 2_000);
      tryContentSearchLocation = schedule;
      cancelContentSearchLocation = () => finish(false);
      schedule();
    });
  }
  const needsDiscard = (documentId: string) => isDirty(documentId) || observation.atRisk(documentId);
  function beginDiscard() {
    if (state.frozen || state.busy || !canLeaveEditor()) return false;
    discardActive = true;
    publish({ ...state, frozen: true });
    return true;
  }
  function endDiscard() {
    discardActive = false;
    publish({ ...state, frozen: false });
  }
  function reportDiscardFailure() {
    publish({
      ...state,
      error:
        "无法确认后台保存已结束，本次操作已取消，内存修改完整保留。请稍后重试。",
    });
  }
  function protect(ids: string[], action: () => void | Promise<void>) {
    if (state.frozen || !canLeaveEditor()) return;
    if (!saveDrainRequired && !saving.size && !ids.some(needsDiscard))
      return action();
    if (!beginDiscard()) return;
    return (async () => {
      try {
        await waitForSaves();
        const dirtyIds = ids.filter(needsDiscard);
        const name =
          dirtyIds.length === 1
            ? state.tabs.find((tab) => tab.documentId === dirtyIds[0])?.fileName
            : undefined;
        if (
          !dirtyIds.length ||
          (await confirmDiscard(
            name
              ? `是否放弃“${name}”的未保存变更或尚未接受外部变化的内存内容？放弃后无法恢复。`
              : "是否放弃全部未保存变更或尚未接受外部变化的内存内容？放弃后无法恢复。"
          ))
        )
          await action();
      } catch {
        reportDiscardFailure();
      } finally {
        endDiscard();
      }
    })();
  }
  function cancelPending() {
    const previous = pending;
    pending = null;
    if (previous)
      void transport.cancelDocument(previous).catch(() => undefined);
  }
  const listeners = new Set<() => void>();
  const recentTabListeners = new Set<() => void>();
  let recentTabIds: string[] = [];
  const parserEstimates = retainInLab ? new WeakMap<object, number>() : undefined;
  let hasRetainedParser = false;
  let stopImageChecks: (() => void) | undefined;
  function checkImagePressure() {
    if (!hasRetainedParser || !images || images.remainingLiveBytes() >= labBytes) return;
    // An incomplete active tree has no final cost yet. Keep the original
    // deadline and charge the latest image costs on publication or expiry.
    if (gracePending && trimTimer !== undefined) checkPublishedParser();
    else trimRetainedParsers();
  }
  let trimPending = false;
  let gracePending = false;
  let publicationBlocked = false;
  let trimTimer: ReturnType<typeof setTimeout> | undefined;
  function cancelParserTrim() {
    clearTimeout(trimTimer);
    trimTimer = undefined;
    trimPending = false;
    gracePending = false;
    publicationBlocked = false;
  }
  function canTrimParsers() {
    return !metadataDisposed && !state.busy && !state.frozen && !trashGate && !editorInputBlocked;
  }
  function scheduleParserTrim(grace = false) {
    // Unlike idle accounting, provisional retention must not be extended
    // by later parse progress, edits or index publication.
    if (gracePending) return;
    clearTimeout(trimTimer);
    trimPending = true;
    gracePending = grace;
    trimTimer = setTimeout(() => trimRetainedParsers("idle"), grace ? 800 : 200);
  }
  function onParserCostChange(documentId: string, editor: EditorState) {
    if (!gracePending) return scheduleParserTrim();
    const pending = trimTimer;
    if (pending === undefined || documentId !== state.snapshot?.documentId || !hasPublishedParse(editor)) return;
    // Finish this dispatch before changing any editor. Rotation or disposal
    // cancels the timer, invalidating all queued checks for this admission.
    queueMicrotask(() => {
      if (!gracePending || trimTimer !== pending || state.snapshot?.documentId !== documentId) return;
      checkPublishedParser();
    });
  }
  function checkPublishedParser() {
    // Keep the original deadline if protection intervenes. A new edit can
    // invalidate the complete parse before the operation releases its guard.
    publicationBlocked = !canTrimParsers();
    if (publicationBlocked) return;
    const id = state.snapshot?.documentId;
    const latest = id && editors.get(id)?.state;
    if (latest && hasPublishedParse(latest)) trimRetainedParsers("published");
  }
  function scheduleGraceCheck() {
    scheduleParserTrim(true);
  }
  function trimRetainedParsers(trigger: TrimTrigger = "other", departing?: string) {
    const wasProvisional = gracePending;
    cancelParserTrim();
    // Even a synchronous trim from view registration could invalidate an
    // exact-state receipt. Resume after the protected operation publishes.
    if (!canTrimParsers()) {
      trimPending = !metadataDisposed;
      gracePending = trimPending && wasProvisional;
      return;
    }
    hasRetainedParser = trimLabParsers(
      editors, recentTabIds,
      (id, editor) => state.snapshot?.documentId === id || hasVisibleView(id, editor),
      images ? Math.min(labBytes, images.remainingLiveBytes()) : labBytes,
      id => setViewResources(id, "pause"), parserEstimates,
      options.parserDecisions?.begin(trigger),
      options.parserGraceLab && !activeDocumentInputOnly && departing && trigger === "active"
        ? { departing, multiple: options.parserGraceLab === "multi", schedule: scheduleGraceCheck } : undefined
    );
    if (images && hasRetainedParser)
      stopImageChecks ??= images.onGrowth(checkImagePressure);
    else if (stopImageChecks) {
      stopImageChecks();
      stopImageChecks = undefined;
    }
  }
  let recentTabSwitch: { order: readonly string[]; index: number; generation: number } | undefined;
  const getRecentTabCandidate = () => recentTabSwitch?.order[recentTabSwitch.index] ?? null;
  const notifyRecentTabCandidate = () => recentTabListeners.forEach(listener => listener());
  function cancelRecentTabSwitch() {
    if (!recentTabSwitch) return;
    recentTabSwitch = undefined;
    notifyRecentTabCandidate();
  }
  const canCycleRecentTabs = () => !!state.snapshot && recentTabIds.length > 1 &&
    !metadataDisposed && !state.busy && !state.frozen && !editorInputBlocked && canLeaveEditor();
  function syncRecentTabOrder(previousTabs: DocumentViewState["tabs"], previousId: string | undefined) {
    if (state.tabs !== previousTabs) {
      const openIds = new Set(state.tabs.map(tab => tab.documentId));
      recentTabIds = recentTabIds.filter(id => openIds.has(id));
    }
    const activeId = state.snapshot?.documentId;
    if (activeId && activeId !== previousId)
      recentTabIds = [activeId, ...recentTabIds.filter(id => id !== activeId)];
  }
  function cancelInvalidRecentTabSwitch() {
    if (recentTabSwitch && (recentTabSwitch.generation !== generation || !canCycleRecentTabs()))
      cancelRecentTabSwitch();
  }
  let revealPending: { requestId: string; handle: string } | null = null;
  const request = (): DocumentRequest => ({
    protocolVersion: 1,
    requestId: crypto.randomUUID(),
  });
  function publish(next: DocumentViewState, adopt?: () => void, notifyClose?: () => void) {
    if (removalGate || folderRemovalGate || duplicateGate || creationGate || (trashGate && !trashGate.cancelled)) next = { ...next, frozen: true };
    if (revealPending && (next.snapshot?.handle !== revealPending.handle || next.busy || next.frozen || !canLeaveEditor())) {
      const old = revealPending; revealPending = null;
      void transport.cancelDocument({ protocolVersion: 1, requestId: old.requestId }).catch(() => undefined);
    }
    const recoveryUnblocked =
      (state.busy && !next.busy) || (state.frozen && !next.frozen);
    const previousTabs = state.tabs;
    const previousEntries = state.entries;
    const previousId = state.snapshot?.documentId;
    const nextId = next.snapshot?.documentId;
    // Capture before subscribers can invalidate/unmount the current reading DOM.
    if (
      previousId !== nextId ||
      (!state.busy && next.busy) ||
      (!state.frozen && next.frozen)
    )
      captureCurrentViewport();
    if (previousId !== nextId) {
      // Preserve the departing view snapshot before parser pause changes its state.
      // A collector may reenter controller operations; never publish the old transition over them.
      if (previousId && next.tabs.some(tab => tab.documentId === previousId)) {
        const beforeCapture = state, beforeGeneration = generation;
        const beforeEditor = editors.get(previousId)?.state;
        scrollCaptures.get(previousId)?.captureSnapshot();
        if (state !== beforeCapture || generation !== beforeGeneration || editors.get(previousId)?.state !== beforeEditor) return;
      }
      // Only the two changed active slots, never every tab on each keystroke.
      for (const id of [previousId, nextId]) {
        const editor = id && editors.get(id);
        if (!id || !editor) continue;
        if (hasVisibleView(id, editor.state)) continue;
        setViewResources(id, id === nextId ? "resume" : retainInLab ? "retain" : "pause");
      }
    }
    state = next;
    if (previousEntries !== next.entries) pruneViewportResets(next.entries);
    adopt?.();
    syncRecentTabOrder(previousTabs, previousId);
    if (retainInLab && (previousId !== nextId || previousTabs !== next.tabs))
      trimRetainedParsers(previousId !== nextId ? "active" : "tabs", previousId);
    else if (publicationBlocked) checkPublishedParser();
    else if (trimPending && trimTimer === undefined && canTrimParsers()) {
      if (gracePending || (images && images.remainingLiveBytes() < labBytes)) trimRetainedParsers("idle");
      else scheduleParserTrim();
    }
    if (previousTabs !== next.tabs) prunePinnedTabs(next.tabs);
    notifyClose?.();
    if (previousTabs !== next.tabs && state.tabs === next.tabs) observation.sync(next.tabs);
    cancelInvalidRecentTabSwitch();
    checkContentSearch?.();
    tryContentSearchLocation?.();
    listeners.forEach((listener) => listener());
    if (recoveryUnblocked) scheduleFaultRecovery();
  }
  async function release(handle: string) {
    try {
      await transport.releaseDocument({ ...request(), handle });
    } catch {
      /* Process shutdown is the final fallback for a failed release request. */
    }
  }
  function retainedContentSearchEntryCurrent(entry: DocumentEntry) {
    if (typeof entry.explicitStandalone !== "boolean" || !entry.locationId || !entry.displayPath)
      return false;
    const peers = state.entries.filter((peer) => sharesDocumentLocation(entry, peer));
    return peers.length === 1 &&
      sameRetainedIdentity(entry, peers[0]) &&
      !state.tabs.some((peer) => sharesDocumentLocation(entry, peer));
  }
  const emptyForRecovery = () => !metadataDisposed &&
    !state.snapshot && !state.tabs.length && !state.entries.length && !state.frozen &&
    !state.removalPending && !state.folderRemovalPending && !saving.size && !editorInputBlocked && canLeaveEditor();
  const pristinePrimaryTabRecovery = () => generation === recoveryGeneration && !state.busy && emptyForRecovery();

  function prepareRecoveredEditor(snapshot: DocumentSnapshot, mode: RecoveredPrimaryTab["mode"], parserPaused = false) {
    const initial = createRawEditorState(snapshot.text, highlightExtensions(), false, { parserPaused });
    return initial.update({ effects: mode === "source"
      ? switchEditorMode("source", sourceWrapping)
      : sourceWrappingEffect(initial, sourceWrapping) }).state;
  }
  function prepareRecoveredViewport(snapshot: DocumentSnapshot, editor: EditorState, position?: MainTabCheckpointViewport) {
    if (!validMainTabCheckpointViewport(position)) return;
    const { documentId, handle, revision, hash } = snapshot;
    recoveredViewports.set(editor.field(editorFaultSession), {
      documentId, handle, revision, hash, position: { ...position },
    });
  }

  async function load(
    select: boolean,
    entry?: DocumentEntry,
    open?: (request: DocumentRequest) => Promise<unknown>,
    createdIntent?: () => boolean,
    purpose: "user" | "background" = "background",
    searchOpen?: {
      current(): boolean;
      hash: string;
      retained?: DocumentEntry;
      adopt(snapshot: DocumentSnapshot, generation: number): void;
    },
    receiptOpen?: { current(): boolean; adopt(receipt: DocumentOpenReceipt, generation: number): void },
    recovery?: { snapshot: DocumentSnapshot; editor: EditorState; pinned: boolean; current: () => boolean; adopt: () => void }
  ) {
    const previous = state.snapshot;
    const target = entry ?? previous;
    if (!select && !target) return;
    const ordinaryPicker = select && !open && !recovery && purpose === "user" && pristinePrimaryTabRecovery();
    const current = ++generation;
    cancelPending();
    const params = request();
    if (!recovery) pending = params;
    if (ordinaryPicker) startupPicker = params;
    const start = performance.now();
    publish({ ...state, busy: true, error: null });
    try {
      let response: DocumentResponse;
      if (recovery) response = { ...params, ok: true, snapshot: recovery.snapshot };
      else {
        const reply = select
          ? await (open ?? transport.selectDocument)(params)
          : await transport.readDocument({ ...params, handle: target!.handle });
        if (!isDocumentResponse(reply, params.requestId)) throw new Error("invalid-response");
        response = reply;
      }
      if (current !== generation) {
        if (
          select &&
          response.ok &&
          response.snapshot &&
          !createdIntent && !searchOpen && !recovery && !state.entries.some(
            (value) => value.handle === response.snapshot?.handle
          )
        )
          await release(response.snapshot.handle);
        return;
      }
      if (!response.ok) {
        if (searchOpen) {
          // The search panel owns preparation errors, including intent cancellation.
          publish({ ...state, busy: false });
          return;
        }
        if (!select && target?.documentId === state.snapshot?.documentId)
          staleDocuments.add(target!.documentId);
        publish({
          ...state,
          busy: false,
          error: ERROR_TEXT[response.error],
          stale:
            select || target?.handle !== state.snapshot?.handle
              ? state.stale
              : !!state.snapshot,
        });
        return;
      }
      const snapshot = response.snapshot;
      if (!snapshot) {
        if (!select) throw new Error("empty-read");
        if (startupPicker === params && pending === params && emptyForRecovery())
          recoveryGeneration = current;
        publish({ ...state, busy: false });
        return;
      }
      if (recovery && (!recovery.current() || metadataDisposed || current !== generation || state.frozen ||
          state.snapshot || state.tabs.length || state.entries.length || editorInputBlocked || !canLeaveEditor())) {
        if (current === generation) publish({ ...state, busy: false });
        return;
      }
      if (receiptOpen && (!receiptOpen.current() || metadataDisposed || current !== generation || editorInputBlocked || !canLeaveEditor())) {
        if (select && !state.entries.some(value => value.handle === snapshot.handle)) await release(snapshot.handle);
        if (current === generation) publish({ ...state, busy: false });
        return;
      }
      // A creation receipt owns its grant until explicit adoption/cleanup. Do
      // not use the ordinary best-effort release path for a cancelled intent.
      if (createdIntent && (!createdIntent() || metadataDisposed || state.frozen || !canLeaveEditor() || state.entries.some(value => locationKey(value) === locationKey(snapshot) && value.documentId !== snapshot.documentId))) {
        publish({ ...state, busy: false });
        return;
      }
      if (
        searchOpen &&
        (!searchOpen.current() ||
          metadataDisposed ||
          (state.frozen && !discardActive) ||
          editorInputBlocked ||
          !canLeaveEditor() ||
          snapshot.hash !== searchOpen.hash ||
          (searchOpen.retained
            ? !sameRetainedIdentity(searchOpen.retained, snapshot) ||
              !retainedContentSearchEntryCurrent(searchOpen.retained)
            : state.entries.some(
                (value) =>
                  value.handle === snapshot.handle ||
                  value.documentId === snapshot.documentId ||
                  locationKey(value) === locationKey(snapshot)
              )))
      ) {
        if (current === generation) publish({ ...state, busy: false });
        return;
      }
      if (
        !select &&
        target &&
        (snapshot.handle !== target.handle ||
          snapshot.documentId !== target.documentId ||
          (!entry &&
            previous &&
            (snapshot.revision < previous.revision ||
              (snapshot.revision === previous.revision &&
                snapshot.hash !== previous.hash))))
      )
        throw new Error("stale-response");
      const previousEntry = state.entries.find(
        (entry) => locationKey(entry) === locationKey(snapshot)
      );
      const existing = state.tabs.find(
        (tab) => tab.documentId === snapshot.documentId
      );
      // Explicit re-selection activates the open instance without replacing its content.
      const active =
        select && existing
          ? {
              ...existing,
              handle: snapshot.handle,
              explicitStandalone: snapshot.explicitStandalone,
              writeCapability: snapshot.writeCapability,
            }
          : snapshot;
      capabilityLifetimes.set(active.handle, {});
      if (!select || !existing) staleDocuments.delete(active.documentId);
      const replaced = state.tabs.find(
        (tab) =>
          locationKey(tab) === locationKey(snapshot) &&
          tab.documentId !== snapshot.documentId
      );
      if (replaced) {
        observation.replaced(replaced.documentId);
        publish({ ...state, frozen: true });
        const approved = await confirmDiscard(
          "文件已被替换。是否放弃旧文档的未保存变更或内存内容并打开新文件？"
        );
        if (!approved || current !== generation || (receiptOpen && (!receiptOpen.current() || metadataDisposed || editorInputBlocked || !canLeaveEditor() || current !== generation))) {
          if (!state.entries.some((entry) => entry.handle === snapshot.handle))
            await release(snapshot.handle);
          if (current === generation)
            publish({ ...state, busy: false, frozen: false });
          return;
        }
      }
      if (replaced) {
        staleDocuments.delete(replaced.documentId);
        scrollPositions.delete(replaced.documentId);
        scrollSnapshots.delete(replaced.documentId);
        releaseFaultOwner(replaced.documentId);
        editors.delete(replaced.documentId);
        visibleImageViews.delete(replaced.documentId);
        search.delete(replaced.documentId);
        reading.delete(replaced.documentId);
        sourceReturn.delete(replaced.documentId);
        viewports.delete(replaced.documentId);
        viewportCaptures.delete(replaced.documentId);
        scrollCaptures.delete(replaced.documentId);
        editorDispatchers.delete(replaced.documentId);
        interactions.delete(replaced.documentId);
        commandTargets.delete(replaced.documentId);
        quickFocusTargets.delete(replaced.documentId);
        contentSearchTargets.delete(replaced.documentId);
        transfers.delete(replaced.documentId);
        saveResults.delete(replaced.documentId);
        uncertain.delete(replaced.documentId);
      }
      if (!select || !existing) {
        observation.accept(active.documentId);
        saveResults.delete(active.documentId);
        uncertain.delete(active.documentId);
        scrollSnapshots.delete(active.documentId);
        viewportCaptures.delete(active.documentId);
        scrollCaptures.delete(active.documentId);
        editorDispatchers.delete(active.documentId);
        visibleImageViews.delete(active.documentId);
        interactions.delete(active.documentId);
        commandTargets.delete(active.documentId);
        quickFocusTargets.delete(active.documentId);
        contentSearchTargets.delete(active.documentId);
        const previousMode = editors.get(active.documentId)?.state;
        const previousFault = previousMode?.field(editorFaultSession);
        const stateStart = onTiming ? performance.now() : 0;
        const nextEditor = recovery?.editor ?? createRawEditorState(
          active.text,
          highlightExtensions(),
          !!previousFault?.fault
        );
        if (previousFault?.fault)
          nextEditor.field(editorFaultSession).fault = previousFault.fault;
        editors.set(active.documentId, {
          state:
            recovery ? nextEditor : previousMode &&
            !previousFault?.fault &&
            getEditorMode(previousMode) === "source"
              ? nextEditor.update({
                  effects: switchEditorMode("source", sourceWrapping),
                }).state
              : nextEditor.update({
                  effects: sourceWrappingEffect(nextEditor, sourceWrapping),
                }).state,
          revision: 0,
        });
        if (!recovery) onTiming?.("stateCreateMs", performance.now() - stateStart);
        bindFaultOwner(active.documentId);
      }
      const tabs = state.tabs.some(
        (tab) =>
          tab.documentId === snapshot.documentId ||
          locationKey(tab) === locationKey(snapshot)
      )
        ? state.tabs.map((tab) =>
            tab.documentId === snapshot.documentId ||
            locationKey(tab) === locationKey(snapshot)
              ? active
              : tab
          )
        : [...state.tabs, active];
      preserveSearchFocus = searchOpen
        ? { documentId: active.documentId, handle: active.handle }
        : undefined;
      if (recovery?.pinned) pinnedTabs.add(active.documentId);
      const reset = viewportResets.get(active.documentId);
      publish({
        tabs,
        entries: state.entries.some(
          (value) => locationKey(value) === locationKey(snapshot)
        )
          ? state.entries.map((value) =>
              locationKey(value) === locationKey(snapshot)
                ? documentEntry(snapshot)
                : value
            )
          : [...state.entries, documentEntry(snapshot)],
        snapshot: active,
        busy: false,
        error: null,
        stale: staleDocuments.has(active.documentId),
        elapsedMs: performance.now() - start,
        frozen: state.frozen,
      }, reset ? () => { reset.reopened = true; recovery?.adopt(); } : recovery?.adopt);
      searchOpen?.adopt(active, current);
      if (purpose === "user" && current === generation && state.snapshot?.handle === active.handle)
        recordActivation(active);
      if (!searchOpen?.retained && previousEntry && previousEntry.handle !== snapshot.handle)
        void release(previousEntry.handle);
      if (receiptOpen && receiptOpen.current() && !metadataDisposed && current === generation &&
          state.snapshot?.documentId === active.documentId && state.snapshot.handle === active.handle)
        receiptOpen.adopt({ documentId: active.documentId, handle: active.handle, kind: existing ? "reused" : "opened" }, current);
    } catch {
      if (pending === params) cancelPending();
      if (current === generation) {
        if (!select && target?.documentId === state.snapshot?.documentId)
          staleDocuments.add(target!.documentId);
        publish({
          ...state,
          busy: false,
          error: recovery ? state.error : "文档通信失败或返回结果无效，请重试或重新选择文件。",
          stale:
            select || target?.handle !== state.snapshot?.handle
              ? state.stale
              : !!state.snapshot,
        });
      }
    } finally {
      if (startupPicker === params) startupPicker = undefined;
      if (pending === params) pending = null;
      // Replacement confirmation owns this lock only inside a selecting request.
      if (select && !recovery && current === generation && state.frozen) endDiscard();
    }
  }
  function clear() {
    metadataEpoch++;
    ++generation;
    cancelPending();
    const previous = state.entries;
    staleDocuments.clear();
    scrollPositions.clear();
    scrollSnapshots.clear();
    for (const id of faultOwners.keys()) releaseFaultOwner(id);
    editors.clear();
    visibleImageViews.clear();
    search.clear();
    reading.clear();
    sourceReturn.clear();
    viewports.clear();
    viewportResets.clear();
    viewportCaptures.clear();
    scrollCaptures.clear();
    editorDispatchers.clear();
    interactions.clear();
    commandTargets.clear();
    quickFocusTargets.clear();
    contentSearchTargets.clear();
    transfers.clear();
    capabilityLifetimes.clear();
    saveResults.clear();
    uncertain.clear();
    publish({
      entries: [],
      tabs: [],
      snapshot: null,
      busy: false,
      error: null,
      stale: false,
      elapsedMs: null,
      frozen: state.frozen,
    });
    for (const entry of previous) void release(entry.handle);
  }
  function activateTab(documentId: string, preserveFocus = false) {
    if (state.frozen || !canLeaveEditor()) return;
    const snapshot = state.tabs.find((tab) => tab.documentId === documentId);
    if (!snapshot) return;
    captureCurrentViewport();
    const activation = ++generation;
    cancelPending();
    preserveSearchFocus = preserveFocus
      ? { documentId, handle: snapshot.handle }
      : undefined;
    publish({
      ...state,
      snapshot,
      busy: false,
      error: null,
      stale: staleDocuments.has(documentId),
      elapsedMs: null,
    });
    if (state.snapshot === snapshot) recordActivation(snapshot);
    return activation;
  }
  function closeTab(documentId: string, removeHandle?: string) {
    const index = state.tabs.findIndex((tab) => tab.documentId === documentId);
    if (index < 0) {
      if (removeHandle) publish({ ...state, entries: state.entries.filter(entry => entry.handle !== removeHandle), frozen: discardActive, removalPending: "ack" });
      return;
    }
    ++generation;
    cancelPending();
    const handle = state.tabs[index].handle;
    const tabs = state.tabs.filter((tab) => tab.documentId !== documentId);
    const reset = removeHandle ? undefined : { reopened: false };
    capabilityLifetimes.delete(handle);
    let snapshot = state.snapshot;
    if (snapshot?.documentId === documentId) {
      // Standalone removal keeps its existing underlying-order fallback.
      const visible = removeHandle ? state.tabs : getVisualTabs();
      const visibleIndex = visible.findIndex(tab => tab.documentId === documentId);
      snapshot = visible[visibleIndex + 1] ?? visible[visibleIndex - 1] ?? null;
    }
    staleDocuments.delete(documentId);
    scrollPositions.delete(documentId);
    scrollSnapshots.delete(documentId);
    releaseFaultOwner(documentId);
    editors.delete(documentId);
    visibleImageViews.delete(documentId);
    search.delete(documentId);
    reading.delete(documentId);
    sourceReturn.delete(documentId);
    viewports.delete(documentId);
    if (reset) viewportResets.set(documentId, reset);
    viewportCaptures.delete(documentId);
    scrollCaptures.delete(documentId);
    editorDispatchers.delete(documentId);
    interactions.delete(documentId);
    commandTargets.delete(documentId);
    quickFocusTargets.delete(documentId);
    contentSearchTargets.delete(documentId);
    transfers.delete(documentId);
    saveResults.delete(documentId);
    uncertain.delete(documentId);
    const next = {
      ...state,
      ...(removeHandle ? { entries: state.entries.filter(entry => entry.handle !== removeHandle), frozen: discardActive, removalPending: "ack" as const } : {}),
      tabs,
      snapshot,
      busy: false,
      error: null,
      stale: !!snapshot && staleDocuments.has(snapshot.documentId),
      elapsedMs: null,
    };
    const notifyLayout = !removeHandle && snapshot
      ? preparePrimaryTabLayoutNotification(next) : undefined;
    const closedLast = !removeHandle && tabs.length === 0 && snapshot === null;
    const closedGeneration = generation;
    const closedWindowDiscardEpoch = windowDiscardEpoch;
    const closedMetadataEpoch = metadataEpoch;
    const notifyNonLast = reset && tabs.length && primaryTabNonLastCloseListeners.size ? () => {
      const intent: PrimaryTabNonLastClose = {
        documentId,
        handle,
        current: () => !metadataDisposed && metadataEpoch === closedMetadataEpoch &&
          windowDiscardEpoch === closedWindowDiscardEpoch && viewportResets.get(documentId) === reset &&
          !reset.reopened && !state.tabs.some(tab => tab.documentId === documentId || tab.handle === handle) &&
          state.entries.some(entry => entry.documentId === documentId && entry.handle === handle),
      };
      for (const listener of primaryTabNonLastCloseListeners) {
        if (!intent.current()) break;
        try { listener(intent); }
        catch { /* Optional metadata observation cannot interrupt document operations. */ }
      }
    } : undefined;
    publish(next, undefined, notifyNonLast);
    notifyLayout?.();
    if (!closedLast || !primaryTabLastCloseListeners.size) return;
    const intent: PrimaryTabLastClose = {
      documentId,
      handle,
      current: () => !metadataDisposed && generation === closedGeneration &&
        windowDiscardEpoch === closedWindowDiscardEpoch && state.tabs.length === 0 && state.snapshot === null,
    };
    for (const listener of primaryTabLastCloseListeners) {
      if (state !== next || !intent.current()) break;
      try { listener(intent); }
      catch { /* Optional metadata observation cannot interrupt document operations. */ }
    }
  }
  async function settleRemoval() {
    if (!removal || removalRunning || !transport.removeStandalone || metadataDisposed) return;
    const captured = removal;
    removalRunning = true;
    try {
      for (let step = 0; step < 5 && removal === captured; step++) {
        const params: RemovalRequest = captured.phase === "state" ? { ...request(), op: "state" } : { ...request(), op: captured.phase, ...captured.operation! };
        let value: unknown;
        try { value = await transport.removeStandalone(params); }
        catch (error) { if (captured.phase === "commit") captured.phase = "query"; throw error; }
        if (metadataDisposed || removal !== captured) return;
        if (!validRemovalResponse(value, params)) { if (captured.phase === "commit") captured.phase = "query"; throw Error("Invalid removal response"); }
        if (value.status === "state") {
          captured.operation = { session: value.session, sequence: value.sequence, handle: captured.entry.handle };
          captured.phase = "begin";
          continue;
        }
        if (captured.phase === "ack") {
          if (value.status !== "acked") throw Error("Removal acknowledgement unknown");
          removal = null;
          publish({ ...state, removalPending: undefined, error: captured.finalError });
          return;
        }
        if (value.status === "issued") { captured.phase = "commit"; continue; }
        if (value.status === "committed" || value.status === "rejected" || (value.status === "busy" && captured.phase === "begin")) {
          const current = state.entries.find(entry => entry.handle === captured.entry.handle);
          if (current?.documentId !== captured.entry.documentId || locationKey(current) !== locationKey(captured.entry)) throw Error("Removal target changed");
          const needsAck = captured.phase !== "begin" || value.status === "committed";
          removalGate = false;
          captured.phase = "ack";
          captured.finalError = value.status === "committed" ? null : "无法移除：文件归属或授权状态已变化，窗口内容完整保留。";
          if (value.status === "committed") closeTab(current.documentId, current.handle);
          else publish({ ...state, frozen: discardActive, error: captured.finalError, removalPending: needsAck ? "ack" : undefined });
          if (!needsAck) { removal = null; return; }
          continue;
        }
        throw Error("Removal outcome unknown");
      }
    } catch {
      if (metadataDisposed || removal !== captured) return;
      if (captured.phase === "state") { removalGate = false; removal = null; }
      publish({ ...state, frozen: removalGate || discardActive, removalPending: removal ? (captured.phase === "ack" ? "ack" : "confirming") : undefined,
        error: captured.phase === "ack" ? "移除结果已确认，但收据尚未确认回收。可重试；暂不能移除其他文件。" : removal ? "移除结果尚未确认，内存内容已保留并锁定。请重试确认结果，勿关闭应用。" : "无法开始移除，窗口内容完整保留。请重试。" });
    } finally { removalRunning = false; }
  }
  interface CommandTargets {
    sourceSelection?: { ready(): boolean; run(action: "above" | "below" | "simplify"): boolean };
    listInput?: { ready(): boolean; run(soft: boolean): boolean };
    indentation?: { ready(): boolean; run(more: boolean): boolean };
    scheduleWrapping?: () => void;
    folding?: { ready(kind: EditorFoldKind): boolean; run(action: HeadingAction): boolean };
  }
  const commandTargets = new Map<string, { incarnation: EditorFaultSession; targets: CommandTargets }>();
  const activeCommandOwner = () => {
    const id = state.snapshot?.documentId;
    const owner = id ? commandTargets.get(id) : undefined;
    return id && owner && !metadataDisposed && editors.get(id)?.state.field(editorFaultSession) === owner.incarnation
      ? { id, owner } : undefined;
  };
  let checkingCommandTarget = false;
  const readyCommandOwner = (kind: "sourceSelection" | "listInput" | "indentation" | "folding", foldKind: EditorFoldKind = "heading") => {
    if (checkingCommandTarget) return undefined;
    const captured = activeCommandOwner();
    if (!captured) return undefined;
    const { id, owner } = captured;
    const target = owner.targets[kind];
    const before = state;
    const editor = editors.get(id);
    if (!target || !editor) return undefined;
    checkingCommandTarget = true;
    try {
      const allowed = kind === "sourceSelection"
        ? controller.canSelectSource(id)
        : kind === "folding"
          ? !reading.has(id) && !isSafeSource(editor.state) && !editor.state.field(editorFaultSession).fault &&
            !editorInputBlocked && !saving.size && !state.frozen && !state.busy && canLeaveEditor() &&
            (foldKind !== "frontmatter" || controller.getMode(id) === "editing")
        : !reading.has(id) && !isSafeSource(editor.state) && !editor.state.field(editorFaultSession).fault &&
          canWrite(id) && !editorInputBlocked && !state.frozen && !state.busy && canLeaveEditor();
      const current = () => state === before && editors.get(id) === editor && activeCommandOwner()?.owner === owner;
      if (!allowed || !current() || target.ready(foldKind) !== true) return undefined;
      return current() ? captured : undefined;
    } catch {
      return undefined;
    } finally {
      checkingCommandTarget = false;
    }
  };
  const canToggleSourceMode = () =>
    !!state.snapshot &&
    editors.has(state.snapshot.documentId) &&
    !editors.get(state.snapshot.documentId)!.state.field(editorFaultSession)
      .fault &&
    !state.frozen &&
    !state.busy &&
    canLeaveEditor();
  const canHistory = (
    direction: "undo" | "redo",
    documentId = state.snapshot?.documentId
  ) => {
    const editor = documentId && editors.get(documentId);
    return (
      !!editor &&
      !reading.has(documentId) &&
      documentId === state.snapshot?.documentId &&
      !state.frozen &&
      !state.busy &&
      canLeaveEditor() &&
      (direction === "undo"
        ? undoDepth(editor.state)
        : redoDepth(editor.state)) > 0 &&
      canWrite(documentId)
    );
  };
  async function openSearchLocation(
    open: (request: DocumentRequest) => Promise<unknown>,
    location: ContentSearchLocation,
    current: () => boolean,
    entry?: DocumentEntry
  ) {
    const retained = entry && { ...entry };
    const preparation = ++contentSearchPreparation;
    cancelContentSearchLocation?.();
    if (
      location.source !== "disk" ||
      location.version ||
      !current() ||
      metadataDisposed ||
      editorInputBlocked ||
      !controller.canSelectFolder() ||
      (retained && !retainedContentSearchEntryCurrent(retained))
    )
      return false;
    const expectedActivation = generation;
    const intentCurrent = () =>
      preparation === contentSearchPreparation && current() && !metadataDisposed;
    const params = request();
    let prepared: DocumentSnapshot | null = null;
    let adopted: { snapshot: DocumentSnapshot; generation: number } | undefined;
    try {
      // Preparing a hit reads through Bun without making the current editor busy.
      const response = await open(params);
      if (!isDocumentResponse(response, params.requestId) || !response.ok) return false;
      prepared = response.snapshot;
      if (
        !prepared ||
        !intentCurrent() ||
        expectedActivation !== generation ||
        editorInputBlocked ||
        !controller.canSelectFolder() ||
        (retained && (!sameRetainedIdentity(retained, prepared) ||
          !retainedContentSearchEntryCurrent(retained)))
      )
        return false;
      const snapshot = prepared;
      await protect([], () => {
        if (!intentCurrent() || expectedActivation !== generation || state.busy ||
            editorInputBlocked || !canLeaveEditor()) return;
        return load(true, undefined, (params) => Promise.resolve({
          ...params, ok: true, snapshot,
        }), undefined, "user", {
          current: intentCurrent,
          hash: location.diskHash,
          retained,
          adopt: (snapshot, generation) => {
            adopted = { snapshot, generation };
          },
        });
      });
    } catch {
      return false;
    } finally {
      if (!retained && prepared && !adopted && !state.entries.some((entry) => entry.handle === prepared?.handle))
        await release(prepared.handle);
    }
    return adopted && intentCurrent()
      ? locateContentSearch(adopted.snapshot, location, intentCurrent, adopted.generation)
      : false;
  }
  const controller = {
    captureContentSearch,
    canCycleRecentTabs,
    getRecentTabCandidate,
    subscribeRecentTabCandidate(this: void, listener: () => void) {
      recentTabListeners.add(listener);
      return () => { recentTabListeners.delete(listener); };
    },
    cycleRecentTabs(): boolean {
      cancelInvalidRecentTabSwitch();
      if (!canCycleRecentTabs()) return false;
      if (!recentTabSwitch) recentTabSwitch = { order: recentTabIds, index: 0, generation };
      const cycle = recentTabSwitch;
      cycle.index = (cycle.index + 1) % cycle.order.length;
      notifyRecentTabCandidate();
      return true;
    },
    finishRecentTabSwitch(): boolean {
      const cycle = recentTabSwitch;
      if (!cycle) return false;
      const candidate = cycle.order[cycle.index];
      recentTabSwitch = undefined;
      try {
        if (cycle.generation !== generation || !candidate ||
            state.snapshot?.documentId === candidate || !canCycleRecentTabs()) return false;
        return activateTab(candidate) !== undefined;
      } finally {
        notifyRecentTabCandidate();
      }
    },
    cancelRecentTabSwitch,
    getVisualTabs,
    captureCleanPrimaryTabs,
    waitForPrimaryTabCapabilities(): Promise<boolean> | undefined {
      if (metadataDisposed || state.tabs.length > CLEAN_PRIMARY_TAB_CAPTURE_LIMIT) return;
      const expected = state, activation = generation;
      const sessions = state.tabs.map(tab => {
        const editor = editors.get(tab.documentId);
        return { id: tab.documentId, revision: editor?.revision,
          incarnation: editor?.state.field(editorFaultSession) };
      });
      const pending = state.tabs.flatMap(tab => {
        const check = capabilityChecks.get(tab.handle);
        return check ? [check.settled] : [];
      });
      if (!pending.length) return;
      return Promise.all(pending).then(results =>
        results.every(Boolean) && !metadataDisposed && state.tabs === expected.tabs && generation === activation &&
        state.snapshot?.documentId === expected.snapshot?.documentId &&
        state.snapshot?.handle === expected.snapshot?.handle &&
        sessions.every(saved => {
          const editor = editors.get(saved.id);
          return !!editor && editor.revision === saved.revision &&
            editor.state.field(editorFaultSession) === saved.incarnation && !saved.incarnation?.fault;
        }) && state.tabs.every(tab => !capabilityChecks.has(tab.handle)));
    },
    canReorderTabs(): boolean {
      return !metadataDisposed && !state.busy && !state.frozen && !editorInputBlocked &&
        !recentTabSwitch && canLeaveEditor();
    },
    canMoveTab(documentId: string, targetId: string): boolean {
      return controller.canDropTab(documentId, targetId) &&
        pinnedTabs.has(documentId) === pinnedTabs.has(targetId);
    },
    moveTab(documentId: string, targetId: string, placement: "before" | "after"): boolean {
      if (!controller.canMoveTab(documentId, targetId)) return false;
      const base = visualOrder ?? state.tabs.map(tab => tab.documentId);
      const group = pinnedTabs.has(documentId);
      const old = base.filter(id => pinnedTabs.has(id) === group);
      const next = old.filter(id => id !== documentId);
      next.splice(next.indexOf(targetId) + (placement === "after" ? 1 : 0), 0, documentId);
      if (next.every((id, index) => id === old[index])) return false;
      let index = 0;
      visualOrder = base.map(id => pinnedTabs.has(id) === group ? next[index++] : id);
      state = { ...state };
      const notifyLayout = preparePrimaryTabLayoutNotification();
      listeners.forEach(listener => listener());
      notifyLayout();
      return true;
    },
    canDropTab(documentId: string, targetId: string): boolean {
      return controller.canReorderTabs() && documentId !== targetId &&
        state.tabs.some(tab => tab.documentId === documentId) &&
        state.tabs.some(tab => tab.documentId === targetId);
    },
    dropTab(documentId: string, targetId: string, placement: "before" | "after"): boolean {
      if (!controller.canDropTab(documentId, targetId)) return false;
      if (pinnedTabs.has(documentId) === pinnedTabs.has(targetId))
        return controller.moveTab(documentId, targetId, placement);
      const next = (visualOrder ?? state.tabs.map(tab => tab.documentId)).filter(id => id !== documentId);
      next.splice(next.indexOf(targetId) + (placement === "after" ? 1 : 0), 0, documentId);
      if (pinnedTabs.has(targetId)) pinnedTabs.add(documentId);
      else pinnedTabs.delete(documentId);
      visualOrder = next;
      state = { ...state };
      const notifyLayout = preparePrimaryTabLayoutNotification();
      listeners.forEach(listener => listener());
      notifyLayout();
      return true;
    },
    canDropTabToEmptyGroup(documentId: string, pinned: boolean): boolean {
      return controller.canReorderTabs() &&
        state.tabs.some(tab => tab.documentId === documentId) &&
        !state.tabs.some(tab => pinnedTabs.has(tab.documentId) === pinned);
    },
    dropTabToEmptyGroup(documentId: string, pinned: boolean): boolean {
      if (!controller.canDropTabToEmptyGroup(documentId, pinned)) return false;
      const next = (visualOrder ?? state.tabs.map(tab => tab.documentId)).filter(id => id !== documentId);
      if (pinned) { pinnedTabs.add(documentId); next.unshift(documentId); }
      else { pinnedTabs.delete(documentId); next.push(documentId); }
      visualOrder = next;
      state = { ...state };
      const notifyLayout = preparePrimaryTabLayoutNotification();
      listeners.forEach(listener => listener());
      notifyLayout();
      return true;
    },
    canMoveActiveTab(direction: -1 | 1): boolean {
      const id = state.snapshot?.documentId;
      const tabs = getVisualTabs();
      const target = tabs[tabs.findIndex(tab => tab.documentId === id) + direction];
      return !!id && !!target && controller.canMoveTab(id, target.documentId);
    },
    moveActiveTab(direction: -1 | 1): boolean {
      if (!controller.canMoveActiveTab(direction)) return false;
      const id = state.snapshot!.documentId;
      const tabs = getVisualTabs();
      const target = tabs[tabs.findIndex(tab => tab.documentId === id) + direction];
      return controller.moveTab(id, target.documentId, direction < 0 ? "before" : "after");
    },
    isTabPinned: (documentId: string) => pinnedTabs.has(documentId),
    canSetActiveTabPinned(pinned: boolean): boolean {
      const active = state.snapshot;
      return !!active && !metadataDisposed && !state.busy && !state.frozen &&
        !editorInputBlocked && canLeaveEditor() &&
        state.tabs.some(tab => tab.documentId === active.documentId) &&
        pinnedTabs.has(active.documentId) !== pinned;
    },
    setActiveTabPinned(pinned: boolean): boolean {
      const active = state.snapshot;
      if (!active || !controller.canSetActiveTabPinned(pinned)) return false;
      if (pinned) pinnedTabs.add(active.documentId);
      else pinnedTabs.delete(active.documentId);
      // The view changes without replaying document or selection effects.
      state = { ...state };
      const notifyLayout = preparePrimaryTabLayoutNotification();
      listeners.forEach(listener => listener());
      notifyLayout();
      return true;
    },
    captureReadingSnapshotSource(): ReadingSnapshotSource | null {
      const snapshot = state.snapshot;
      if (!snapshot || metadataDisposed || state.frozen || state.busy || state.stale ||
          editorInputBlocked || !canLeaveEditor() || snapshot.byteLength > READER_SNAPSHOT_MAX_BYTES ||
          searchDocumentStatus(snapshot, editors.get(snapshot.documentId)) !== "clean")
        return null;
      return savedReadingSource(snapshot);
    },
    getIndependentReadingSnapshotKind: () => independentReadingCandidate()?.kind,
    captureIndependentReadingSnapshot() {
      const candidate = independentReadingCandidate();
      if (!candidate) return undefined;
      const { handle, documentId, revision } = candidate.snapshot;
      return {
        kind: candidate.kind,
        origin: { handle, documentId, revision, bufferRevision: candidate.editor.revision, activation: generation },
        request: candidate.kind === "saved"
          ? savedReadingSource(candidate.snapshot)
          : encodeReadingBuffer(candidate.raw, candidate.snapshot),
      };
    },
    getContentSearchActivation: () => generation,
    shouldAutoFocusEditor(documentId: string) {
      return (
        preserveSearchFocus?.documentId !== documentId ||
        state.snapshot?.handle !== preserveSearchFocus.handle
      );
    },
    registerContentSearchTarget(documentId: string, target: ContentSearchTarget) {
      const incarnation = editors.get(documentId)?.state.field(editorFaultSession);
      if (!incarnation || metadataDisposed) return { notifyReady: () => undefined, release: () => undefined };
      const owner = { incarnation, target };
      const notifyReady = () => {
        if (contentSearchTargets.get(documentId) === owner && locationOwnerCurrent(documentId, incarnation))
          tryContentSearchLocation?.();
      };
      contentSearchTargets.set(documentId, owner);
      notifyReady();
      return {
        notifyReady,
        release: () => { if (contentSearchTargets.get(documentId) === owner) contentSearchTargets.delete(documentId); },
      };
    },
    async activateContentSearchLocation(
      location: ContentSearchLocation,
      current: () => boolean
    ) {
      contentSearchPreparation++;
      cancelContentSearchLocation?.();
      const version = location.version;
      if (!version || !current()) return false;
      const target = state.tabs.find(
        (tab) => tab.documentId === version.documentId && tab.handle === version.handle
      );
      if (!target || !contentSearchLocationValid(target, location)) return false;
      const activation = activateTab(target.documentId, true);
      return activation === undefined
        ? false
        : locateContentSearch(target, location, current, activation);
    },
    openContentSearchLocation: (
      open: (request: DocumentRequest) => Promise<unknown>,
      location: ContentSearchLocation,
      current: () => boolean
    ) => openSearchLocation(open, location, current),
    openRetainedContentSearchLocation: (
      entry: DocumentEntry,
      open: (request: DocumentRequest) => Promise<unknown>,
      location: ContentSearchLocation,
      current: () => boolean
    ) => openSearchLocation(open, location, current, entry),
    acquireCreationGate: (): string | null => {
      if (metadataDisposed || editorInputBlocked || !controller.canSelectFolder()) return null;
      const token = crypto.randomUUID();
      creationGate = { token, cancelled: false };
      publish({ ...state, frozen: true });
      return token;
    },
    creationGateCurrent: (token: string) => creationGate?.token === token && !creationGate.cancelled && !metadataDisposed && !discardActive && !editorInputBlocked && canLeaveEditor(),
    releaseCreationGate: (token: string) => {
      if (creationGate?.token !== token) return;
      creationGate = null;
      publish({ ...state, frozen: discardActive });
    },
    canDuplicate: () => {
      const snapshot = state.snapshot;
      const editor = snapshot && editors.get(snapshot.documentId);
      return !metadataDisposed && !state.frozen && !state.busy && !saving.size && !editorInputBlocked && canLeaveEditor() && !!snapshot && !!editor && !editor.state.field(editorFaultSession).fault && !state.stale && !observation.atRisk(snapshot.documentId) && ["saved", "dirty"].includes(controller.getSaveStatus(snapshot.documentId).status);
    },
    acquireDuplicateSource: (handle: string, documentId: string): DuplicateSource | null => {
      if (!controller.canDuplicate() || state.snapshot?.handle !== handle || state.snapshot.documentId !== documentId) return null;
      const snapshot = state.snapshot;
      const source: DuplicateSource = { handle, documentId, expectedRevision: snapshot.revision, expectedHash: snapshot.hash, bufferRevision: editors.get(documentId)!.revision, gateToken: crypto.randomUUID() };
      duplicateGate = { source, cancelled: false };
      publish({ ...state, frozen: true });
      return source;
    },
    matchesDuplicateSource: (source: DuplicateSource) => !metadataDisposed && !discardActive && !editorInputBlocked && !saving.size && !state.stale && !observation.atRisk(source.documentId) && canLeaveEditor() && state.snapshot?.handle === source.handle && state.snapshot.documentId === source.documentId && state.snapshot.revision === source.expectedRevision && state.snapshot.hash === source.expectedHash && editors.get(source.documentId)?.revision === source.bufferRevision && !editors.get(source.documentId)?.state.field(editorFaultSession).fault && ["saved", "dirty"].includes(controller.getSaveStatus(source.documentId).status),
    duplicateSourceCurrent: (source: DuplicateSource) => duplicateGate?.source === source && !duplicateGate.cancelled && controller.matchesDuplicateSource(source),
    duplicateRawText: (source: DuplicateSource): string | null => controller.duplicateSourceCurrent(source) ? editors.get(source.documentId)!.state.field(rawText) : null,
    releaseDuplicateSource: (source: DuplicateSource) => {
      if (duplicateGate?.source !== source) return;
      duplicateGate = null;
      publish({ ...state, frozen: discardActive });
    },
    // Only the application exit/reload guard may bypass this particular owner.
    // Keep its freeze until the receipt settles; cancellation cannot revive an
    // old auto-activation intent or send an as-yet unsent publication.
    beginWindowDiscard: () => {
      if (trashGate && !trashGate.cancelled) { trashGate.cancelled = true; publish({ ...state, frozen: discardActive }); }
      if (!duplicateGate && !creationGate) {
        if (!beginDiscard()) return false;
        windowDiscardEpoch++;
        return true;
      }
      if (removalGate || folderRemovalGate || discardActive || state.busy || !canLeaveEditor()) return false;
      windowDiscardEpoch++;
      if (duplicateGate) duplicateGate.cancelled = true;
      if (creationGate) creationGate.cancelled = true;
      discardActive = true;
      publish({ ...state, frozen: true });
      return true;
    },
    beginTrashProtection: async () => {
      if (metadataDisposed || trashGate || state.busy || state.frozen || editorInputBlocked || !canLeaveEditor()) return null;
      const gate: TrashGate = { token: crypto.randomUUID(), cancelled: false, captured: [] };
      trashGate = gate;
      let acquired = false;
      publish({ ...state, frozen: true });
      try {
        await waitForSaves();
        if (metadataDisposed || trashGate !== gate || gate.cancelled || editorInputBlocked || !canLeaveEditor()) return null;
        gate.captured = state.tabs.map(tab => ({ handle: tab.handle, documentId: tab.documentId, revision: tab.revision, hash: tab.hash, editor: editors.get(tab.documentId)?.state, buffer: editors.get(tab.documentId)?.revision, dirty: needsDiscard(tab.documentId) }));
        acquired = true;
        return gate.token;
      } catch { controller.releaseTrashProtection(gate.token); reportDiscardFailure(); return null;
      } finally {
        if (!acquired) controller.releaseTrashProtection(gate.token);
      }
    },
    trashProtectionCurrent: (token: string) => {
      const gate = trashGate;
      return !metadataDisposed && !!gate && gate.token === token && !gate.cancelled && !discardActive && !editorInputBlocked && !saving.size && canLeaveEditor() && gate.captured.length === state.tabs.length && gate.captured.every(old => {
        const tab = state.tabs.find(tab => tab.handle === old.handle && tab.documentId === old.documentId), editor = editors.get(old.documentId);
        return !!tab && tab.revision === old.revision && tab.hash === old.hash && editor?.state === old.editor && editor?.revision === old.buffer && needsDiscard(old.documentId) === old.dirty;
      });
    },
    trashNeedsDiscard: (items: TrashAffected[]) => items.some(item => needsDiscard(item.documentId)),
    releaseTrashProtection: (token: string) => {
      if (trashGate?.token !== token) return;
      trashGate = null;
      publish({ ...state, frozen: discardActive });
    },
    suspendTrashProtection: (token: string) => { if (trashGate?.token === token) { trashGate.cancelled = true; publish({ ...state, frozen: discardActive }); } },
    resumeTrashProtection: (token: string) => {
      if (trashGate?.token !== token || state.frozen || state.busy || discardActive) return false;
      trashGate.cancelled = false;
      if (!controller.trashProtectionCurrent(token)) { trashGate.cancelled = true; return false; }
      publish({ ...state, frozen: true }); return true;
    },
    markTrashUncertain: (items: { documentId: string }[]) => { for (const item of items) trashUncertain.add(item.documentId); publish({ ...state }); },
    clearTrashUncertain: (items: { documentId: string }[]) => { for (const item of items) trashUncertain.delete(item.documentId); publish({ ...state }); },
    prepareTrashedDocument: (token: string, result: TrashPublication) => {
      if (!controller.trashProtectionCurrent(token)) throw Error("trash-confirmation-changed");
      for (const item of result.documents) {
        const entry = state.entries.find(entry => entry.handle === item.handle);
        if (entry && entry.documentId !== item.documentId) throw Error("trash-document-binding");
      }
      const removed = new Set(result.documents.map(item => item.handle));
      const tabs = state.tabs.filter(tab => !removed.has(tab.handle));
      const oldIndex = state.tabs.findIndex(tab => tab.documentId === state.snapshot?.documentId);
      const snapshot = state.snapshot && !removed.has(state.snapshot.handle) ? state.snapshot : tabs[Math.min(Math.max(0, oldIndex), tabs.length - 1)] ?? null;
      const removedIds = state.tabs.filter(tab => removed.has(tab.handle)).map(tab => tab.documentId);
      const nextEditors = new Map(editors);
      captureCurrentViewport();
      for (const id of removedIds) nextEditors.delete(id);
      if (snapshot && snapshot.documentId !== state.snapshot?.documentId) {
        const editor = nextEditors.get(snapshot.documentId);
        if (editor) nextEditors.set(snapshot.documentId, { ...editor, state: editor.state.update({ effects: resumeEditorParser(editor.state), annotations: Transaction.addToHistory.of(false) }).state });
      }
      const next: DocumentViewState = { ...state, entries: state.entries.filter(entry => !removed.has(entry.handle)), tabs, snapshot, frozen: discardActive, error: null, stale: !!snapshot && staleDocuments.has(snapshot.documentId), elapsedMs: null };
      return { next, nextEditors, removedIds, closed: result.documents.map(item => item.handle), trashToken: token };
    },
    swapTrashedDocument: (prepared: { next: DocumentViewState; nextEditors: typeof editors; trashToken: string }) => {
      const previous = state;
      state = prepared.next; editors = prepared.nextEditors; generation++;
      pruneViewportResets(state.entries);
      for (const id of viewportCaptures.keys()) if (!editors.has(id)) viewportCaptures.delete(id);
      for (const id of scrollCaptures.keys()) if (!editors.has(id)) scrollCaptures.delete(id);
      for (const id of editorDispatchers.keys()) if (!editors.has(id)) editorDispatchers.delete(id);
      for (const id of interactions.keys()) if (!editors.has(id)) interactions.delete(id);
      for (const id of commandTargets.keys()) if (!editors.has(id)) commandTargets.delete(id);
      for (const id of quickFocusTargets.keys()) if (!editors.has(id)) quickFocusTargets.delete(id);
      for (const id of contentSearchTargets.keys()) if (!editors.has(id)) contentSearchTargets.delete(id);
      prunePinnedTabs(state.tabs);
      syncRecentTabOrder(previous.tabs, previous.snapshot?.documentId);
      if (trashGate?.token === prepared.trashToken) trashGate = null;
      if (retainInLab) trimRetainedParsers();
    },
    canBeginFolderRemoval: () => !metadataDisposed && !removal && !state.folderRemovalPending && !state.busy && !state.frozen && canLeaveEditor(),
    beginFolderRemoval: async () => {
      if (!controller.canBeginFolderRemoval()) return false;
      folderRemovalGate = true;
      publish({ ...state, frozen: true, folderRemovalPending: "confirming", error: null });
      try { await waitForSaves(); return !metadataDisposed; }
      catch { folderRemovalGate = false; publish({ ...state, frozen: discardActive, folderRemovalPending: undefined }); reportDiscardFailure(); return false; }
    },
    confirmFolderRemovalClose: async (documents: FolderRemovalDocument[]) => {
      if (!folderRemovalGate || metadataDisposed) return false;
      const risky = documents.filter(item => needsDiscard(item.documentId));
      return !risky.length || await confirmDiscard(`是否放弃以下文档的未保存变更或尚未接受外部变化的内存内容并关闭？放弃后无法恢复。\n${risky.map(item => item.fileName).join("\n")}`);
    },
    setFolderRemovalStatus: (phase: "confirming" | "ack" | null, error: string | null = null) => {
      folderRemovalGate = phase === "confirming";
      publish({ ...state, frozen: folderRemovalGate || discardActive, folderRemovalPending: phase ?? undefined, error });
    },
    prepareFolderRemoval: (result: FolderRemovalPublication) => {
      if (!folderRemovalGate || metadataDisposed) throw Error("folder-removal-gate");
      const known = new Map(state.entries.map(entry => [entry.handle, entry]));
      if ([...result.closed, ...result.standalone].some(handle => !known.has(handle))) throw Error("folder-removal-identity");
      const closed = new Set(result.closed), revoked = new Set(result.revoked), standalone = new Set(result.standalone);
      if (result.closed.some(handle => !state.tabs.some(tab => tab.handle === handle)) || result.revoked.some(handle => state.tabs.some(tab => tab.handle === handle) && !closed.has(handle)) || result.standalone.some(handle => revoked.has(handle))) throw Error("folder-removal-membership");
      const promote = <T extends DocumentEntry>(entry: T): T => standalone.has(entry.handle) && entry.explicitStandalone !== true ? { ...entry, explicitStandalone: true } : entry;
      const tabs = state.tabs.filter(tab => !closed.has(tab.handle)).map(promote);
      const oldIndex = state.tabs.findIndex(tab => tab.documentId === state.snapshot?.documentId);
      const snapshot = state.snapshot && !closed.has(state.snapshot.handle) ? tabs.find(tab => tab.documentId === state.snapshot!.documentId)! : (state.tabs.slice(oldIndex + 1).map(tab => tabs.find(item => item.documentId === tab.documentId)).find(Boolean) ?? [...state.tabs.slice(0, oldIndex)].reverse().map(tab => tabs.find(item => item.documentId === tab.documentId)).find(Boolean) ?? null);
      const removedIds = state.tabs.filter(tab => closed.has(tab.handle)).map(tab => tab.documentId);
      const nextEditors = new Map(editors);
      captureCurrentViewport();
      for (const id of removedIds) nextEditors.delete(id);
      if (snapshot?.documentId !== state.snapshot?.documentId && snapshot) {
        const editor = nextEditors.get(snapshot.documentId);
        if (editor) nextEditors.set(snapshot.documentId, { ...editor, state: editor.state.update({ effects: resumeEditorParser(editor.state), annotations: Transaction.addToHistory.of(false) }).state });
      }
      const next: DocumentViewState = { ...state, entries: state.entries.filter(entry => !revoked.has(entry.handle)).map(promote), tabs, snapshot, frozen: discardActive, folderRemovalPending: "ack", busy: false, error: null, stale: !!snapshot && staleDocuments.has(snapshot.documentId), elapsedMs: null };
      return { next, nextEditors, removedIds, closed: result.closed };
    },
    swapPrepared: (prepared: { next: DocumentViewState; nextEditors: typeof editors }) => {
      const previous = state;
      state = prepared.next;
      pruneViewportResets(state.entries);
      prunePinnedTabs(state.tabs);
      syncRecentTabOrder(previous.tabs, previous.snapshot?.documentId);
      editors = prepared.nextEditors;
      if (retainInLab) trimRetainedParsers();
      for (const id of viewportCaptures.keys()) if (!editors.has(id)) viewportCaptures.delete(id);
      for (const id of scrollCaptures.keys()) if (!editors.has(id)) scrollCaptures.delete(id);
      for (const id of editorDispatchers.keys()) if (!editors.has(id)) editorDispatchers.delete(id);
      for (const id of interactions.keys()) if (!editors.has(id)) interactions.delete(id);
      for (const id of commandTargets.keys()) if (!editors.has(id)) commandTargets.delete(id);
      for (const id of quickFocusTargets.keys()) if (!editors.has(id)) quickFocusTargets.delete(id);
      for (const id of contentSearchTargets.keys()) if (!editors.has(id)) contentSearchTargets.delete(id);
      folderRemovalGate = false;
      generation++;
    },
    flushPreparedEffects: (prepared: { removedIds: string[]; closed: string[] }) => {
      const safely = (effect: () => void) => { try { effect(); } catch { console.error("folder-removal-effect"); } };
      for (const handle of prepared.closed) capabilityLifetimes.delete(handle);
      for (const id of prepared.removedIds) {
        staleDocuments.delete(id); scrollPositions.delete(id); scrollSnapshots.delete(id); reading.delete(id); sourceReturn.delete(id); viewports.delete(id); { viewportCaptures.delete(id); scrollCaptures.delete(id); editorDispatchers.delete(id); interactions.delete(id); commandTargets.delete(id); quickFocusTargets.delete(id); contentSearchTargets.delete(id); } transfers.delete(id); saveResults.delete(id); uncertain.delete(id); trashUncertain.delete(id);
        safely(() => releaseFaultOwner(id)); safely(() => search.delete(id));
      }
      safely(() => observation.sync(state.tabs));
      for (const listener of listeners) safely(listener);
      safely(scheduleFaultRecovery);
    },
    setStandaloneRemovalEligibility: (eligible: (handle: string) => boolean) => { removalEligible = eligible; },
    canRemoveStandalone: (handle: string | null) => !!handle && !!transport.removeStandalone && !metadataDisposed && !removal && !state.folderRemovalPending && !state.busy && !state.frozen && canLeaveEditor() && state.entries.some(entry => entry.handle === handle && entry.explicitStandalone !== false) && removalEligible(handle),
    removeStandalone: (handle: string) => {
      if (!controller.canRemoveStandalone(handle)) return;
      const entry = state.entries.find(entry => entry.handle === handle)!;
      return protect([entry.documentId], async () => {
        const current = state.entries.find(candidate => candidate.handle === handle);
        if (metadataDisposed || removal || current?.documentId !== entry.documentId || locationKey(current) !== locationKey(entry) || !removalEligible(handle) || !canLeaveEditor()) return;
        removalGate = true;
        removal = { entry: current, phase: "state", finalError: null };
        publish({ ...state, frozen: true, error: null, removalPending: "confirming" });
        await settleRemoval();
      });
    },
    retryStandaloneRemoval: () => settleRemoval(),
    search,
    /** Release only a derived view-owned extension, including during frozen teardown. */
    releaseSearchPresentation: (
      documentId: string,
      session: EditorFaultSession,
      extension: Extension,
    ) => {
      const editor = editors.get(documentId);
      if (
        editor?.state.field(editorFaultSession) !== session ||
        sourceSearchPresentation.get(editor.state) !== extension
      ) return undefined;
      const transaction = editor.state.update({
        effects: sourceSearchPresentation.reconfigure([]),
        annotations: Transaction.addToHistory.of(false),
      });
      editors.set(documentId, { state: transaction.state, revision: editor.revision });
      return transaction;
    },
    canRunEditorFold: (kind: EditorFoldKind = "heading") => !!readyCommandOwner("folding", kind),
    runEditorFold: (action: HeadingAction = {}) => {
      const ownedAction = { ...action, kind: action.kind ?? "heading" };
      const captured = readyCommandOwner("folding", ownedAction.kind);
      return captured?.owner.targets.folding?.run(ownedAction) ?? false;
    },
    canIndentSource: () => !!readyCommandOwner("indentation"),
    runSourceIndentation: (more: boolean, documentId: string) => {
      if (state.snapshot?.documentId !== documentId) return false;
      const captured = readyCommandOwner("indentation");
      return captured?.owner.targets.indentation?.run(more) ?? false;
    },
    canRunListInput: () => !!readyCommandOwner("listInput"),
    runListInput: (soft: boolean, documentId: string) => {
      if (state.snapshot?.documentId !== documentId) return false;
      const captured = readyCommandOwner("listInput");
      return captured?.owner.targets.listInput?.run(soft) ?? false;
    },
    canSelectSource: (documentId = state.snapshot?.documentId) => {
      const editor = documentId && editors.get(documentId);
      return !metadataDisposed && !!editor &&
        documentId === state.snapshot?.documentId &&
        getEditorMode(editor.state) === "source" && !isSafeSource(editor.state) &&
        !editor.state.field(editorFaultSession).fault &&
        !state.frozen && !state.busy && canLeaveEditor();
    },
    canRunSourceSelection: () => !!readyCommandOwner("sourceSelection"),
    runSourceSelection: (action: "above" | "below" | "simplify", documentId: string) => {
      if (state.snapshot?.documentId !== documentId) return false;
      const captured = readyCommandOwner("sourceSelection");
      return captured?.owner.targets.sourceSelection?.run(action) ?? false;
    },
    setSourceWrapping: (enabled: boolean) => {
      controller.setDisplayPreferences(enabled, showFenceNumbers);
    },
    setDisplayPreferences: (enabled: boolean, numbers: boolean) => {
      if (typeof enabled !== "boolean" || typeof numbers !== "boolean" || metadataDisposed) return;
      sourceWrapping = enabled;
      showFenceNumbers = numbers;
      if (state.frozen || state.busy || !canLeaveEditor()) return;
      const id = state.snapshot?.documentId;
      const editor = id && editors.get(id);
      if (!editor || !controller.needsDisplayPreferences(id)) return;
      // Hidden cached states keep their old geometry until their view is restored.
      const scheduleWrapping = activeCommandOwner()?.owner.targets.scheduleWrapping;
      if (scheduleWrapping) scheduleWrapping();
      else controller.applyDisplayPreferences(id, editor.state);
    },
    needsDisplayPreferences: (documentId: string) => {
      const editor = editors.get(documentId);
      return (
        !metadataDisposed && documentId === state.snapshot?.documentId &&
        !!editor && !isSafeSource(editor.state) &&
        (getSourceWrapping(editor.state) !== sourceWrapping ||
          (getEditorMode(editor.state) === "editing" && editor.state.facet(fenceLineNumbers) !== showFenceNumbers))
      );
    },
    applyDisplayPreferences: (
      documentId: string,
      expected: EditorState,
      scroll?: StateEffect<unknown>
    ) => {
      const editor = editors.get(documentId);
      if (
        !controller.needsDisplayPreferences(documentId) || editor?.state !== expected ||
        state.frozen || state.busy || !canLeaveEditor()
      ) return false;
      const effects: StateEffect<unknown>[] = [];
      if (getSourceWrapping(expected) !== sourceWrapping)
        effects.push(sourceWrappingEffect(expected, sourceWrapping));
      const toggleNumbers = getEditorMode(expected) === "editing" &&
        expected.facet(fenceLineNumbers) !== showFenceNumbers;
      if (toggleNumbers) effects.push(numbering.reconfigure(fenceLineNumbers.of(showFenceNumbers)));
      if (scroll && (toggleNumbers || getEditorMode(expected) === "source")) effects.push(scroll);
      const transaction = expected.update({
        effects, annotations: Transaction.addToHistory.of(false),
      });
      return dispatchEditor(documentId, transaction);
    },
    isSafeSource: (documentId: string) => {
      const editor = editors.get(documentId);
      return !!editor && isSafeSource(editor.state);
    },
    getEditorFault: (documentId: string) =>
      editors.get(documentId)?.state.field(editorFaultSession),
    enterSafeSource: (documentId: string, session: EditorFaultSession) => {
      const editor = editors.get(documentId);
      if (
        metadataDisposed ||
        editor?.state.field(editorFaultSession) !== session ||
        !session.fault ||
        session.recoveryFailed ||
        state.frozen ||
        state.busy ||
        !canLeaveEditor()
      )
        return false;
      if (isSafeSource(editor.state)) return true;
      try {
        const activeBeforeCapture = state.snapshot?.documentId;
        const effects = safeSourceEffects();
        // View geometry can itself be unavailable after a presentation fault.
        // Preserve scroll when possible, but never make it a recovery dependency.
        if (state.snapshot?.documentId === documentId) {
          try {
            const scroll = scrollCaptures.get(documentId)?.captureSnapshot();
            if (scroll) effects.push(scroll);
          } catch {
            // The accepted editor state remains the source of recovery truth.
          }
        }
        if (editors.get(documentId)?.state !== editor.state || state.snapshot?.documentId !== activeBeforeCapture ||
          metadataDisposed || state.busy || state.frozen || !canLeaveEditor()) return false;
        const transaction = editor.state.update({
          effects,
          selection: editor.state.selection.asSingle(),
          annotations: Transaction.addToHistory.of(false),
        });
        const applied = state.snapshot?.documentId === documentId
          ? dispatchEditor(documentId, transaction)
          : controller.updateEditor(documentId, transaction);
        const recovered = editors.get(documentId);
        return applied && !!recovered && isSafeSource(recovered.state);
      } catch {
        session.recoveryFailed = true;
        publish({
          ...state,
          error: "安全源码恢复失败，内存状态已保留；请勿关闭文档。",
        });
        return false;
      }
    },
    injectEditorFault: (kind: EditorFaultKind) => {
      if (!canToggleSourceMode()) return false;
      const documentId = state.snapshot!.documentId;
      const editor = editors.get(documentId)!;
      if (kind === "presentation" && getEditorMode(editor.state) !== "editing")
        return false;
      const session = editor.state.field(editorFaultSession);
      session.inject = kind;
      const transaction = editor.state.update({
        effects: kind === "parser" ? restartParserForFaultTest() : [],
        annotations: Transaction.addToHistory.of(false),
        selection: editor.state.selection,
      });
      const applied = dispatchEditor(documentId, transaction);
      if (!applied && session.inject === kind) session.inject = null;
      return applied;
    },
    canToggleSourceMode,
    canChangeReadingTheme: () =>
      !state.frozen && !state.busy && canLeaveEditor(),
    captureCurrentViewport,
    getMode: (documentId: string) => {
      const editor = editors.get(documentId);
      return editor && getEditorMode(editor.state) === "source"
        ? "source"
        : reading.has(documentId)
          ? "reading"
          : "editing";
    },
    registerViewportCapture: (documentId: string, collect: () => DocumentViewport | undefined) => {
      const incarnation = editors.get(documentId)?.state.field(editorFaultSession);
      const recovery = incarnation && recoveredViewports.get(incarnation);
      const registration = {
        checkpoint(expectedState: EditorState) {
          if (!primaryTabViewportListeners.size) return;
          const expected = state;
          const current = () => !metadataDisposed && state === expected &&
            state.snapshot?.documentId === documentId && state.snapshot.explicitStandalone === false &&
            !state.busy && !state.frozen && !state.stale && !state.removalPending && !state.folderRemovalPending && !saving.size &&
            !editorInputBlocked && !!incarnation && !incarnation.fault &&
            viewportCaptures.get(documentId) === registration &&
            editors.get(documentId)?.state === expectedState &&
            expectedState.field(editorFaultSession) === incarnation;
          if (!current() || !canLeaveEditor() || !current()) return;
          const clean = captureCleanPrimaryTabs();
          if (!clean.ok || !clean.current() || !current()) return;
          const previous = viewports.get(documentId);
          registration.capture();
          const measured = viewports.get(documentId);
          if (!current() || !clean.current() || !measured || measured === previous || !measured.moved) return;
          const { from, offset, ratio } = measured.geometry;
          if (!validMainTabCheckpointViewport({ from, offset, ratio })) return;
          for (const listener of primaryTabViewportListeners) {
            if (!current() || !clean.current() || viewports.get(documentId) !== measured) return;
            try { listener({ handle: expected.snapshot!.handle, documentId }); }
            catch { /* Optional persistence must not interrupt scrolling. */ }
          }
        },
        recover() {
          const position = recovery?.position;
          if (!recovery || !position || !incarnation) return;
          const current = (expected: EditorState) => {
            const active = state.snapshot;
            const editor = editors.get(documentId);
            return !metadataDisposed && !incarnation.fault && viewportCaptures.get(documentId) === registration &&
              recovery.position === position && active?.documentId === recovery.documentId &&
              active.handle === recovery.handle && active.revision === recovery.revision && active.hash === recovery.hash &&
              editor?.state === expected && editor.revision === 0 && expected.field(editorFaultSession) === incarnation;
          };
          const editor = editors.get(documentId);
          if (!editor || !current(editor.state)) return;
          return {
            position,
            current,
            consume(expected: EditorState) {
              if (!current(expected)) return false;
              recovery.position = undefined;
              return true;
            },
          };
        },
        capture() {
          try {
            const before = editors.get(documentId);
            if (metadataDisposed || !incarnation || !before ||
              viewportCaptures.get(documentId) !== registration ||
              before.state.field(editorFaultSession) !== incarnation) return;
            const baseline = state.tabs.find(tab => tab.documentId === documentId);
            const collected = collect();
            if (!collected) return;
            const { from, offset, ratio, revision } = collected;
            const after = editors.get(documentId);
            if (metadataDisposed || viewportCaptures.get(documentId) !== registration ||
              after?.state !== before.state || after.revision !== before.revision ||
              after.state.field(editorFaultSession) !== incarnation || revision !== after.revision ||
              !Number.isSafeInteger(from) || from < 0 || from > after.state.field(rawText).length ||
              !Number.isFinite(offset) || !Number.isFinite(ratio)) return;
            if (!recovery && ratio > 0 && ratio <= 1) scrolledSessions.add(incarnation);
            viewports.set(documentId, {
              geometry: { from, offset, ratio, revision }, incarnation,
              baseline: baseline && { handle: baseline.handle, hash: baseline.hash, revision: baseline.revision },
              moved: scrolledSessions.has(incarnation),
            });
          } catch {
            // Detached geometry and failed measurements must not block document operations.
          }
        },
        release() {
          if (viewportCaptures.get(documentId) === registration) viewportCaptures.delete(documentId);
        },
      };
      if (incarnation && !metadataDisposed) viewportCaptures.set(documentId, registration);
      return registration;
    },
    getViewport: (documentId: string) => viewports.get(documentId)?.geometry,
    canToggleReadingMode: () =>
      canToggleSourceMode() &&
      controller.getMode(state.snapshot!.documentId) !== "source",
    toggleReadingMode: () => {
      if (!controller.canToggleReadingMode()) return false;
      const id = state.snapshot!.documentId;
      captureCurrentViewport();
      if (reading.has(id)) reading.delete(id);
      else reading.add(id);
      publish({ ...state });
      return true;
    },
    toggleSourceMode: () => {
      if (!canToggleSourceMode()) return false;
      const documentId = state.snapshot!.documentId;
      const editor = editors.get(documentId)!;
      captureCurrentViewport();
      if (state.snapshot?.documentId !== documentId || editors.get(documentId)?.state !== editor.state || !canToggleSourceMode()) return false;
      const previous = controller.getMode(documentId);
      const scroll = scrollCaptures.get(documentId)?.captureSnapshot();
      if (state.snapshot?.documentId !== documentId || editors.get(documentId)?.state !== editor.state || !canToggleSourceMode()) return false;
      const nextMode = getEditorMode(editor.state) === "editing" ? "source" : "editing";
      const effect = switchEditorMode(nextMode, sourceWrapping);
      if (nextMode === "editing" && editor.state.facet(fenceLineNumbers) !== showFenceNumbers)
        effect.push(numbering.reconfigure(fenceLineNumbers.of(showFenceNumbers)));
      const transaction = editor.state.update({
        effects: scroll ? [...effect, scroll] : effect,
        selection: editor.state.selection.asSingle(),
        annotations: Transaction.addToHistory.of(false),
      });
      const applied = dispatchEditor(documentId, transaction);
      const after = editors.get(documentId);
      if (applied && state.snapshot?.documentId === documentId &&
        after?.state.field(editorFaultSession) === editor.state.field(editorFaultSession) &&
        controller.getMode(documentId) === getEditorMode(transaction.state)) {
        if (previous !== "source") sourceReturn.set(documentId, previous);
        if (previous === "source" && sourceReturn.get(documentId) === "reading")
          reading.add(documentId);
        else reading.delete(documentId);
        const next = { ...state };
        const notifyLayout = preparePrimaryTabLayoutNotification(next);
        publish(next);
        notifyLayout();
      }
      return applied;
    },
    registerEditorScroll: (documentId: string, collect: () => { state: EditorState; effect?: StateEffect<unknown>; offset?: number } | undefined) => {
      const incarnation = editors.get(documentId)?.state.field(editorFaultSession);
      const recovery = incarnation && recoveredViewports.get(incarnation);
      let collecting = false;
      const current = (expected: EditorState) => !metadataDisposed && !!incarnation &&
        scrollCaptures.get(documentId) === registration &&
        editors.get(documentId)?.state === expected && expected.field(editorFaultSession) === incarnation;
      const registration = {
        requiresUserMovement: !!recovery,
        savePosition(expectedState: EditorState, offset: number, userMovement = false) {
          if (current(expectedState) && Number.isFinite(offset) && offset >= 0) {
            scrollPositions.set(documentId, offset);
            if (recovery && userMovement) recovery.position = undefined;
            const moved = recovery ? userMovement : offset > 0;
            if (incarnation && moved && !scrolledSessions.has(incarnation)) scrolledSessions.add(incarnation);
          }
        },
        captureSnapshot(): StateEffect<unknown> | undefined {
          if (collecting) return;
          collecting = true;
          try {
            const before = editors.get(documentId);
            if (!before || !current(before.state)) return;
            const collected = collect();
            if (!collected) return;
            const { state: captured, effect, offset } = collected;
            if (captured !== before.state || !current(before.state) ||
              editors.get(documentId)?.revision !== before.revision) return;
            const validOffset = offset !== undefined && Number.isFinite(offset) && offset >= 0;
            if (validOffset) scrollPositions.set(documentId, offset);
            if (effect) scrollSnapshots.set(documentId, { doc: captured.doc, effect });
            else if (validOffset) scrollSnapshots.delete(documentId);
            return effect;
          } catch { return; }
          finally { collecting = false; }
        },
        release() {
          if (scrollCaptures.get(documentId) === registration) scrollCaptures.delete(documentId);
        },
      };
      if (incarnation && !metadataDisposed) scrollCaptures.set(documentId, registration);
      return registration;
    },
    canWrite,
    refreshWriteCapability,
    canUndo: () => canHistory("undo"),
    canRedo: () => canHistory("redo"),
    runHistory: (
      direction: "undo" | "redo",
      documentId = state.snapshot?.documentId
    ): boolean => {
      if (!documentId || !canHistory(direction, documentId)) return false;
      let applied = false;
      const generated = (direction === "undo" ? undo : redo)({
        state: editors.get(documentId)!.state,
        dispatch: (transaction) => { applied = dispatchEditor(documentId, transaction); },
      });
      return generated && applied;
    },
    registerEditorDispatch: (documentId: string, dispatch: (transaction: Transaction) => void) => {
      const incarnation = editors.get(documentId)?.state.field(editorFaultSession);
      if (!incarnation || metadataDisposed) return () => undefined;
      const owner = { incarnation, dispatch };
      editorDispatchers.set(documentId, owner);
      scheduleFaultRecovery();
      return () => {
        if (editorDispatchers.get(documentId) !== owner) return;
        editorDispatchers.delete(documentId);
        scheduleFaultRecovery();
      };
    },
    registerEditorCommandTargets: (documentId: string, targets: CommandTargets) => {
      const incarnation = editors.get(documentId)?.state.field(editorFaultSession);
      if (!incarnation || metadataDisposed) return () => undefined;
      const owner = { incarnation, targets: { ...targets } };
      commandTargets.set(documentId, owner);
      return () => {
        if (commandTargets.get(documentId) === owner) commandTargets.delete(documentId);
      };
    },
    getSnapshot: () => state,
    canRevealDocument: () => !!state.snapshot && !["missing", "replaced"].includes(observation.status(state.snapshot.documentId) ?? "") && !state.busy && !state.frozen && !saving.size && !revealPending && canLeaveEditor(),
    revealCurrentDocument: () => controller.dispatchDocumentPath("reveal"),
    openDefaultDocument: () => controller.dispatchDocumentPath("open-default"),
    async dispatchDocumentPath(action: "reveal" | "open-default") {
      if (!controller.canRevealDocument() || !state.snapshot) return;
      const target = { ...request(), handle: state.snapshot.handle };
      revealPending = target;
      publish({ ...state });
      try {
        const response = await (action === "reveal" ? transport.revealDocument?.(target) : transport.openDefaultDocument?.(target));
        if (revealPending !== target || state.snapshot?.handle !== target.handle || !canLeaveEditor()) return;
        if (!isDocumentResponse(response, target.requestId) || !response.ok)
          publish({ ...state, error: action === "reveal" ? "无法发起 Finder 定位，请确认文件仍存在且授权有效。" : "无法用系统默认应用打开，请确认文件仍存在且有默认关联。" });
      } catch {
        if (revealPending === target && state.snapshot?.handle === target.handle && canLeaveEditor())
          publish({ ...state, error: action === "reveal" ? "Finder 定位请求失败，请重试。" : "系统默认应用打开请求失败，请重试。" });
      } finally {
        if (revealPending === target) revealPending = null;
        publish({ ...state });
      }
    },
    subscribe(this: void, listener: () => void) {
      listeners.add(listener);
      return () => {
        listeners.delete(listener);
      };
    },
    select: () => controller.selectWith(),
    selectWith: (open?: (request: DocumentRequest) => Promise<unknown>) => {
      if (!state.frozen && canLeaveEditor()) {
        if (saving.size || saveDrainRequired)
          return protect([], () => load(true, undefined, open, undefined, "user"));
        return load(true, undefined, open, undefined, "user");
      }
    },
    canSelectFolder: () =>
      !state.frozen && !state.busy && !saving.size && canLeaveEditor(),
    canRestorePrimaryTab: pristinePrimaryTabRecovery,
    waitingForStartupPicker: () => state.busy && !!startupPicker && pending === startupPicker && emptyForRecovery(),
    async adoptRecoveredPrimaryTab(
      snapshot: DocumentSnapshot,
      mode: "editing" | "source",
      pinned: boolean,
      current: () => boolean,
      onAdopt?: () => void,
      viewport?: MainTabCheckpointViewport,
      standalone = false,
    ) {
      if (!current() || !pristinePrimaryTabRecovery() || !isDocumentSnapshot(snapshot) || snapshot.explicitStandalone !== standalone)
        return false;
      const started = performance.now();
      const editor = prepareRecoveredEditor(snapshot, mode);
      onTiming?.("stateCreateMs", performance.now() - started);
      if (!current() || !pristinePrimaryTabRecovery()) return false;
      let adopted = false;
      try {
        await load(true, undefined, undefined, undefined, "background", undefined, undefined,
          { snapshot, editor, pinned, current, adopt: () => {
            prepareRecoveredViewport(snapshot, editor, viewport);
            adopted = true;
            onAdopt?.();
          } });
      } catch {
        // A subscriber failure after publication cannot return the adopted grant to Bun.
      }
      return adopted;
    },
    async adoptRecoveredPrimaryGroup(
      count: number,
      activeIndex: number,
      read: (index: number) => Promise<RecoveredPrimaryTab | undefined>,
      current: () => boolean,
      onAdopt: (tabs: readonly DocumentSnapshot[]) => void,
      standaloneIndices: readonly number[] = []
    ) {
      if (!Number.isSafeInteger(count) || count < 2 || count > CLEAN_PRIMARY_TAB_CAPTURE_LIMIT ||
          !Number.isSafeInteger(activeIndex) || activeIndex < 0 || activeIndex >= count) return false;
      if (!validStandaloneIndices(standaloneIndices, count)) return false;
      const independent = new Set(standaloneIndices);
      const eligible = () => current() && pristinePrimaryTabRecovery();
      const started = performance.now();
      const tabs: DocumentSnapshot[] = [];
      const prepared: { editor: EditorState; pinned: boolean; viewport?: MainTabCheckpointViewport }[] = [];
      let seenUnpinned = false;
      let stateCreateMs = 0;
      for (let index = 0; index < count; index++) {
        // Yield before the next read. Bun checks all grants again before the last item.
        if (index > 0) await new Promise<void>((resolve) => setTimeout(resolve, 0));
        if (!eligible()) return false;
        const tab = await read(index);
        if (!tab || !eligible()) return false;
        const { snapshot, mode, pinned, viewport } = tab;
        if (!isDocumentSnapshot(snapshot) || snapshot.explicitStandalone !== independent.has(index) || !snapshot.locationId || !snapshot.displayPath ||
            tabs.some(peer => sharesDocumentLocation(peer, snapshot)) || (seenUnpinned && pinned)) return false;
        seenUnpinned ||= !pinned;
        const stateStarted = performance.now();
        const editor = prepareRecoveredEditor(snapshot, mode, index !== activeIndex);
        stateCreateMs += performance.now() - stateStarted;
        prepared.push({ editor, pinned, viewport });
        tabs.push(snapshot);
      }
      onTiming?.("stateCreateMs", stateCreateMs);
      if (!eligible()) return false;
      const snapshot = tabs[activeIndex];
      const entries = tabs.map(documentEntry);
      ++generation;
      let adopted = false;
      try {
        publish({ ...state, tabs, entries, snapshot, error: null, stale: false, elapsedMs: performance.now() - started }, () => {
          for (const [index, tab] of tabs.entries()) {
            capabilityLifetimes.set(tab.handle, {});
            editors.set(tab.documentId, { state: prepared[index].editor, revision: 0 });
            prepareRecoveredViewport(tab, prepared[index].editor, prepared[index].viewport);
            if (prepared[index].pinned) pinnedTabs.add(tab.documentId);
            bindFaultOwner(tab.documentId);
          }
          recentTabIds = [snapshot.documentId, ...tabs.filter(tab => tab !== snapshot).map(tab => tab.documentId)];
          adopted = true;
          onAdopt(tabs);
        });
      } catch {
        // A subscriber failure after publication cannot return the adopted grants to Bun.
      }
      return adopted;
    },
    adoptCreatedDocument: async (snapshot: DocumentSnapshot, current: () => boolean) => {
      if (metadataDisposed || !current() || !controller.canSelectFolder()) return false;
      let ready = false;
      await protect([], () => { ready = true; });
      if (!ready || metadataDisposed || !current() || !controller.canSelectFolder()) return false;
      await load(true, undefined, params => Promise.resolve({ ...params, ok: true, snapshot }), current, "user");
      return state.tabs.some(tab => tab.handle === snapshot.handle && tab.documentId === snapshot.documentId);
    },
    runWorkspaceAction: (action: () => void | Promise<void>) => {
      if (!controller.canSelectFolder()) return;
      // Availability is not settlement: a completed/expired save still needs
      // the backend barrier before changing root ownership or scan generations.
      return protect([], action);
    },
    runMetadataRescan: async (action: () => void | Promise<void>) => {
      if (metadataDisposed || !controller.canSelectFolder()) return;
      const expected = metadataEpoch;
      let ready = false;
      // The save settlement barrier must finish and unfreeze before the long
      // metadata task. Other workspace ownership operations retain protect().
      await protect([], () => { ready = true; });
      if (ready && expected === metadataEpoch && controller.canSelectFolder()) await action();
    },
    openWorkspaceEntryWithReceipt: async (root: string, entry: string, current: () => boolean = () => true): Promise<DocumentOpenReceipt | undefined> => {
      if (!current() || metadataDisposed || !controller.canSelectFolder() || !transport.openWorkspaceDocument) return undefined;
      let receipt: DocumentOpenReceipt | undefined;
      let adoptedGeneration = -1;
      await protect([], async () => {
        if (!current() || metadataDisposed) return;
        await load(true, undefined, params => transport.openWorkspaceDocument!({ ...params, root, entry }), undefined, "user", undefined, {
          current,
          adopt: (value, at) => { receipt = value; adoptedGeneration = at; },
        });
      });
      return receipt && current() && !metadataDisposed && generation === adoptedGeneration &&
        state.snapshot?.documentId === receipt.documentId && state.snapshot.handle === receipt.handle ? receipt : undefined;
    },
    activateWithReceipt: async (entry: DocumentEntry, current: () => boolean = () => true): Promise<DocumentOpenReceipt | undefined> => {
      if (!current() || metadataDisposed || state.frozen || !canLeaveEditor()) return undefined;
      const existing = state.tabs.find(tab => tab.documentId === entry.documentId);
      if (existing) {
        const activated = activateTab(existing.documentId);
        return activated !== undefined && current() && generation === activated && !metadataDisposed &&
          state.snapshot?.documentId === existing.documentId && state.snapshot.handle === existing.handle
          ? { documentId: existing.documentId, handle: existing.handle, kind: "reused" } : undefined;
      }
      if (!state.entries.some(value => value.handle === entry.handle)) return undefined;
      let receipt: DocumentOpenReceipt | undefined;
      let adoptedGeneration = -1;
      await protect([], async () => {
        if (!current() || metadataDisposed) return;
        await load(false, entry, undefined, undefined, "user", undefined, {
          current,
          adopt: (value, at) => { receipt = value; adoptedGeneration = at; },
        });
      });
      return receipt && current() && !metadataDisposed && generation === adoptedGeneration &&
        state.snapshot?.documentId === receipt.documentId && state.snapshot.handle === receipt.handle ? receipt : undefined;
    },
    openWorkspaceEntry: (root: string, entry: string, current: () => boolean = () => true) => {
      if (!current()) return;
      if (!controller.canSelectFolder() || !transport.openWorkspaceDocument)
        return;
      const open = (params: DocumentRequest) =>
        transport.openWorkspaceDocument!({ ...params, root, entry });
      return protect([], () => current() ? load(true, undefined, open, undefined, "user") : undefined);
    },
    reload: () =>
      protect(state.snapshot ? [state.snapshot.documentId] : [], () =>
        load(false)
      ),
    activate: async (entry: DocumentEntry, current: () => boolean = () => true) => {
      if (!current()) return;
      if (state.frozen || !canLeaveEditor()) return;
      if (state.tabs.some((tab) => tab.documentId === entry.documentId))
        activateTab(entry.documentId);
      else if (state.entries.some((value) => value.handle === entry.handle))
        await protect([], () => current() ? load(false, entry, undefined, undefined, "user") : undefined);
    },
    activateTab(documentId: string) {
      activateTab(documentId);
    },
    subscribePrimaryTabViewportChange(listener: (target: { handle: string; documentId: string }) => void) {
      if (metadataDisposed) return () => undefined;
      primaryTabViewportListeners.add(listener);
      return () => { primaryTabViewportListeners.delete(listener); };
    },
    subscribePrimaryTabLayoutChange(listener: (target: { handle: string; documentId: string }) => void) {
      if (metadataDisposed) return () => undefined;
      primaryTabLayoutListeners.add(listener);
      return () => { primaryTabLayoutListeners.delete(listener); };
    },
    subscribePrimaryTabLastClose(listener: (intent: PrimaryTabLastClose) => void) {
      if (metadataDisposed) return () => undefined;
      primaryTabLastCloseListeners.add(listener);
      return () => { primaryTabLastCloseListeners.delete(listener); };
    },
    subscribePrimaryTabNonLastClose(listener: (intent: PrimaryTabNonLastClose) => void) {
      if (metadataDisposed) return () => undefined;
      primaryTabNonLastCloseListeners.add(listener);
      return () => { primaryTabNonLastCloseListeners.delete(listener); };
    },
    subscribeActivation(listener: (target: { handle: string; documentId: string }) => void) {
      activationListeners.add(listener);
      return () => { activationListeners.delete(listener); };
    },
    registerQuickFocusTarget(documentId: string, target: QuickFocusTarget) {
      const incarnation = editors.get(documentId)?.state.field(editorFaultSession);
      if (!incarnation || metadataDisposed) return () => undefined;
      const owner = { incarnation, target };
      quickFocusTargets.set(documentId, owner);
      if (locationOwnerCurrent(documentId, incarnation))
        for (const listener of quickFocusListeners) listener();
      return () => { if (quickFocusTargets.get(documentId) === owner) quickFocusTargets.delete(documentId); };
    },
    subscribeQuickFocus(listener: () => void) {
      quickFocusListeners.add(listener);
      return () => { quickFocusListeners.delete(listener); };
    },
    focusQuickDocument(documentId: string): "missing" | "blocked" | "focused" {
      if (metadataDisposed || editorInputBlocked || saving.size || state.snapshot?.documentId !== documentId || state.busy || state.frozen || !canLeaveEditor()) return "blocked";
      const owner = quickFocusTargets.get(documentId);
      if (!owner || !locationOwnerCurrent(documentId, owner.incarnation)) return "missing";
      if (focusingQuickDocument) return "blocked";
      const before = state;
      const editor = editors.get(documentId);
      focusingQuickDocument = true;
      try {
        if (owner.target.ready() !== true || state !== before || editors.get(documentId) !== editor ||
            quickFocusTargets.get(documentId) !== owner || !locationOwnerCurrent(documentId, owner.incarnation)) return "blocked";
        owner.target.focus();
        return "focused";
      } catch {
        return "blocked";
      } finally {
        focusingQuickDocument = false;
      }
    },
    closeTab: (documentId: string) =>
      protect([documentId], () => closeTab(documentId)),
    closeActive: () => {
      if (state.snapshot)
        return protect([state.snapshot.documentId], () =>
          closeTab(state.snapshot!.documentId)
        );
    },
    getScrollPosition: (documentId: string) =>
      scrollPositions.get(documentId) ?? 0,
    getScrollSnapshot: (documentId: string) => {
      const saved = scrollSnapshots.get(documentId);
      return saved?.doc === editors.get(documentId)?.state.doc
        ? saved?.effect
        : undefined;
    },
    clear: (beforeClear?: () => Promise<void>) =>
      protect(
        state.tabs.map((tab) => tab.documentId),
        () => {
          if (!beforeClear) return clear();
          publish({ ...state, frozen: true });
          return beforeClear().then(clear).finally(endDiscard);
        }
      ),
    dispose: () => {
      cancelContentSearchLocation?.();
      preserveSearchFocus = undefined;
      if (creationGate) creationGate.cancelled = true;
      if (duplicateGate) duplicateGate.cancelled = true;
      if (revealPending) {
        void transport.cancelDocument({ protocolVersion: 1, requestId: revealPending.requestId }).catch(() => undefined);
        revealPending = null;
      }
      metadataDisposed = true;
      stopImageChecks?.();
      cancelParserTrim();
      viewportResets.clear();
      viewportCaptures.clear();
    scrollCaptures.clear();
    editorDispatchers.clear();
    interactions.clear();
    commandTargets.clear();
    quickFocusTargets.clear();
    contentSearchTargets.clear();
      cancelRecentTabSwitch();
      recentTabListeners.clear();
      pinnedTabs.clear();
      visualOrder = undefined;
      quickFocusListeners.clear();
      activationListeners.clear();
      primaryTabLayoutListeners.clear();
      primaryTabViewportListeners.clear();
      primaryTabLastCloseListeners.clear();
      primaryTabNonLastCloseListeners.clear();
      for (const id of faultOwners.keys()) releaseFaultOwner(id);
      search.clear();
      metadataEpoch++;
      observation.dispose();
      if (saving.size || saveDrainRequired) {
        void waitForSaves()
          .then(clear)
          .catch(() => undefined);
      } else clear();
    },
    isDirty,
    hasDiscardable: () => state.tabs.some(tab => needsDiscard(tab.documentId)),
    externalStatus: observation.status,
    externalMessage: observation.message,
    applyExternalObservation: observation.apply,
    refreshExternalObservations: observation.refresh,
    hasDirty: () => state.tabs.some((tab) => isDirty(tab.documentId)),
    waitForSaves,
    hasSaves: () => saving.size > 0,
    canSave: () =>
      !!transport.saveDocument &&
      canLeaveEditor() &&
      !state.frozen &&
      !state.busy &&
      !!state.snapshot &&
      canWrite(state.snapshot.documentId) &&
      !saving.size &&
      !uncertain.has(state.snapshot.documentId) &&
      !trashUncertain.has(state.snapshot.documentId) &&
      isDirty(state.snapshot.documentId),
    getSaveStatus: (documentId: string): SaveViewStatus =>
      saving.has(documentId)
        ? { status: "saving" }
        : saveResults.get(documentId)?.status === "failed" ||
            saveResults.get(documentId)?.status === "uncertain"
          ? saveResults.get(documentId)!
          : isDirty(documentId)
            ? { status: "dirty" }
            : { status: "saved" },
    save: () => {
      const baseline = state.snapshot;
      if (
        !baseline ||
        !canWrite(baseline.documentId) ||
        !transport.saveDocument ||
        state.frozen ||
        state.busy ||
        saving.size ||
        uncertain.has(baseline.documentId) ||
        trashUncertain.has(baseline.documentId) ||
        !isDirty(baseline.documentId) ||
        !canLeaveEditor()
      )
        return;
      const editor = editors.get(baseline.documentId)!;
      const text = editor.state.field(rawText);
      const params = {
        ...request(),
        handle: baseline.handle,
        documentId: baseline.documentId,
        expectedRevision: baseline.revision,
        expectedHash: baseline.hash,
        bufferRevision: editor.revision,
      };
      const operation = Promise.resolve().then(async () => {
        let dispatched = false;
        try {
          const outcome = await incrementalSave(
            params,
            baseline,
            text,
            (request) => {
              dispatched = true;
              return transport.saveDocument!(request);
            },
            (value) => transfers.set(baseline.documentId, value)
          );
          const response = outcome.response;
          if (!isDocumentResponse(response, outcome.requestId))
            throw Error("invalid save response");
          if (!response.ok) {
            if (response.error === "READ_ONLY") {
              applyCapability(baseline.handle, {
                writable: false,
                reason: "unavailable",
              });
              void refreshWriteCapability(baseline.handle);
            }
            if (response.error === "SAVE_UNCERTAIN")
              uncertain.add(baseline.documentId);
            saveResults.set(baseline.documentId, {
              status:
                response.error === "SAVE_UNCERTAIN" ? "uncertain" : "failed",
              message: ERROR_TEXT[response.error],
            });
            return;
          }
          const next = response.snapshot;
          if (
            !next ||
            response.savedBufferRevision !== params.bufferRevision ||
            next.documentId !== baseline.documentId ||
            next.handle !== baseline.handle ||
            next.text !== text ||
            next.revision <= baseline.revision
          )
            throw Error("mismatched save response");
          saveResults.set(baseline.documentId, { status: "saved" });
          staleDocuments.delete(baseline.documentId);
          publish({
            ...state,
            entries: state.entries.map((entry) =>
              entry.handle === next.handle
                ? { ...entry, writeCapability: next.writeCapability }
                : entry
            ),
            tabs: state.tabs.map((tab) =>
              tab.documentId === baseline.documentId ? next : tab
            ),
            snapshot:
              state.snapshot?.documentId === baseline.documentId
                ? next
                : state.snapshot,
            stale:
              state.snapshot?.documentId === baseline.documentId
                ? false
                : state.stale,
          });
        } catch {
          if (dispatched) uncertain.add(baseline.documentId);
          saveResults.set(baseline.documentId, {
            status: dispatched ? "uncertain" : "failed",
            message: dispatched
              ? "保存通信失败或回执无效，结果未确认；内存修改已保留。请核对磁盘后再继续。"
              : "保存准备失败，尚未请求写盘；内存修改已保留。",
          });
        } finally {
          saving.delete(baseline.documentId);
          publish({ ...state });
        }
      });
      saveDrainRequired = true;
      saving.set(baseline.documentId, operation);
      publish({ ...state });
      return operation;
    },
    beginDiscard,
    endDiscard,
    reportDiscardFailure,
    registerEditorInteraction: (documentId: string, check: () => boolean) => {
      const incarnation = editors.get(documentId)?.state.field(editorFaultSession);
      if (!incarnation || metadataDisposed) return { notify: () => undefined, release: () => undefined };
      const owner = { incarnation, check };
      const current = () => !metadataDisposed && state.snapshot?.documentId === documentId &&
        interactions.get(documentId) === owner && editors.get(documentId)?.state.field(editorFaultSession) === incarnation;
      interactions.set(documentId, owner);
      if (current()) {
        cancelInvalidRecentTabSwitch();
        scheduleFaultRecovery();
      }
      return {
        notify: () => {
          if (!current()) return;
          controller.setSourceWrapping(sourceWrapping);
          if (!current()) return;
          publish({ ...state });
          scheduleFaultRecovery();
        },
        release: () => {
          if (interactions.get(documentId) !== owner) return;
          interactions.delete(documentId);
          if (state.snapshot?.documentId === documentId) scheduleFaultRecovery();
        },
      };
    },
    isEditorInputBlocked: () => editorInputBlocked,
    setEditorInputBlocked: (blocked: boolean) => {
      if (editorInputBlocked === blocked) return;
      editorInputBlocked = blocked;
      publish({ ...state });
    },
    getEditor: (documentId: string) => editors.get(documentId),
    measureMarkdownTrees: () => measureMarkdownTrees(editors, (id, editor) => {
      if (state.snapshot?.documentId === id) return "active";
      return hasVisibleView(id, editor) ? "visible" : "background";
    }),
    // Only a mounted split view may retain its parser and image widgets across focus changes.
    registerVisibleImageView: (id: string) => {
      const incarnation = editors.get(id)?.state.field(editorFaultSession);
      if (!activeDocumentInputOnly || !incarnation || metadataDisposed) return;
      const owner = { incarnation };
      const current = () => !metadataDisposed && visibleImageViews.get(id) === owner &&
        editors.get(id)?.state.field(editorFaultSession) === incarnation;
      visibleImageViews.set(id, owner);
      setViewResources(id, "detach");
      if (state.snapshot?.documentId !== id) setViewResources(id, "resume");
      if (retainInLab) trimRetainedParsers();
      return {
        snapshot: (expected: EditorState) => current() && editors.get(id)?.state === expected
          ? state.tabs.find(tab => tab.documentId === id) : undefined,
        release: () => {
          if (!current()) return;
          visibleImageViews.delete(id);
          setViewResources(id, state.snapshot?.documentId === id ? "detach" : retainInLab ? "retain" : "pause");
          if (retainInLab) trimRetainedParsers();
        },
      };
    },
    getSaveTransfer: (documentId: string) => transfers.get(documentId),
    updateEditor: (documentId: string, transaction: Transaction) => {
      const editor = editors.get(documentId);
      if (
        !editor ||
        state.frozen ||
        state.busy ||
        transaction.startState !== editor.state
      )
        return false;
      const raw = transaction.state.field(rawText);
      const rawChanged = raw !== editor.state.field(rawText);
      const contentChanged = transaction.docChanged || rawChanged;
      if (
        contentChanged &&
        (editorInputBlocked || !canWrite(documentId) || reading.has(documentId) ||
          (activeDocumentInputOnly && state.snapshot?.documentId !== documentId))
      )
        return false;
      if (
        contentChanged &&
        new TextEncoder().encode(raw).length > MAX_DOCUMENT_BYTES
      ) {
        publish({
          ...state,
          error: "编辑后内容超过 1 MiB，本次操作未应用，原有内容完整保留。",
        });
        return false;
      }
      editors.set(documentId, {
        state: transaction.state,
        revision: editor.revision + (rawChanged ? 1 : 0),
      });
      if (hasRetainedParser && !metadataDisposed && parserCostChanged(editor.state, transaction.state))
        onParserCostChange(documentId, transaction.state);
      if (dispatchAttempt?.documentId === documentId && dispatchAttempt.transaction === transaction)
        dispatchAttempt.applied = true;
      if (!isSafeSource(editor.state) && isSafeSource(transaction.state))
        reading.delete(documentId);
      if (
        contentChanged ||
        isSafeSource(editor.state) !== isSafeSource(transaction.state) ||
        getEditorMode(editor.state) !== getEditorMode(transaction.state)
      )
        publish({ ...state });
      return true;
    },
  };
  return controller;
}
