import {
  ParseContext,
  syntaxTree,
  syntaxTreeAvailable,
} from "@codemirror/language";
import { StateField, type EditorState, type Text } from "@codemirror/state";
import { ViewPlugin, type ViewUpdate } from "@codemirror/view";
import {
  Parser,
  type Input,
  type Tree,
  type TreeFragment,
} from "@lezer/common";

import { MARKDOWN_GRAMMAR } from "../shared/markdown-profile";

import { needsBackgroundParsing } from "./background-parsing";
import {
  editorFaultSession,
  reportEditorFault,
  type EditorFaultSession,
} from "./editor-fault";
import {
  estimateMarkdownTreeCost,
  MARKDOWN_ACTIVE_TREE_BUDGET,
  MARKDOWN_DERIVED_TOTAL_BUDGET,
  type MarkdownTreeCost,
} from "./markdown-cache-cost";
import {
  decodeMarkdownTree,
  type MarkdownParseRequest,
  type MarkdownParseResponse,
} from "./markdown-tree-wire";

export interface MarkdownWorker {
  postMessage(message: MarkdownParseRequest): void;
  terminate(): void;
  onmessage: ((event: MessageEvent<MarkdownParseResponse>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  onmessageerror: ((event: MessageEvent) => void) | null;
}
type WorkerFactory = () => MarkdownWorker;
let workerFactory: WorkerFactory | undefined;
export type MarkdownWorkPolicy = "wait" | "quiet-restart";
let workPolicy: MarkdownWorkPolicy = "wait";
/** Captured per session, allowing isolated same-build diagnostic comparisons. */
export function setMarkdownWorkPolicy(policy: MarkdownWorkPolicy) {
  const previous = workPolicy;
  workPolicy = policy;
  return previous;
}
/** Browser entry installs the bundled worker. Existing non-browser consumers stay synchronous. */
export function setMarkdownWorkerFactory(factory: WorkerFactory | undefined) {
  const previous = workerFactory;
  workerFactory = factory;
  return previous;
}
interface Request {
  id: number;
  doc: Text;
  promise: Promise<void>;
  resolve: () => void;
  tree?: Tree;
  cost?: MarkdownTreeCost;
}

/** Derived, disposable parser work only. Text/history/save state never lives here. */
export class MarkdownParseSession {
  readonly factory = workerFactory;
  readonly policy = workPolicy;
  private worker?: MarkdownWorker;
  private active = false;
  // A view can reject or defer a prepared transaction. Once attached, only
  // actual view updates (including a remount) may replace the pending work.
  private viewManaged = false;
  private viewGeneration = 0;
  private serial = 0;
  private latest?: Request;
  private running?: Request;
  // A viewport-limited CM parse can already hold the complete worker tree.
  // Keep only its provenance across view destruction, not the document or tree.
  private accepted?: {
    doc: WeakRef<Text>;
    tree: WeakRef<Tree>;
    cost: MarkdownTreeCost;
  };
  private timer?: ReturnType<typeof setTimeout>;
  private quietTimer?: ReturnType<typeof setTimeout>;
  private restartedSinceCompletion = false;
  private counts = {
    started: 0,
    completed: 0,
    terminated: 0,
    staleDiscarded: 0,
    restarts: 0,
  };
  constructor(private readonly fault: EditorFaultSession) {}
  request(doc: Text): Request {
    if (this.latest?.doc === doc) return this.latest;
    const wakePrevious = this.latest?.resolve;
    const generation = this.viewGeneration;
    let resolve = () => {
      /* Assigned by the synchronous Promise executor below. */
    };
    const promise = new Promise<void>((done) => {
      resolve = done;
    });
    this.latest = { id: ++this.serial, doc, promise, resolve };
    if (this.quietTimer) clearTimeout(this.quietTimer);
    if (
      this.policy === "quiet-restart" &&
      this.running &&
      !this.restartedSinceCompletion
    ) {
      // Experimental coalescing interval, not an input latency target.
      this.quietTimer = setTimeout(() => {
        this.quietTimer = undefined;
        if (
          !this.active ||
          !this.running ||
          this.running === this.latest ||
          this.restartedSinceCompletion
        )
          return;
        this.restartedSinceCompletion = true;
        this.counts.restarts++;
        this.running.resolve();
        this.running = undefined;
        this.releaseWorker();
        this.pump();
      }, 32);
    }
    // Avoid flattening/posting the document inside synchronous state.update.
    queueMicrotask(() => {
      // A state replacement can destroy the old view in this same turn.
      // Resolving its wait would let its scheduler request stale text.
      if (generation !== this.viewGeneration) return;
      wakePrevious?.();
      this.pump();
    });
    return this.latest;
  }
  private acceptedCost(doc: Text, tree: Tree) {
    const previous = this.accepted;
    return previous?.doc.deref() === doc && previous.tree.deref() === tree
      ? previous.cost
      : undefined;
  }
  /** CM may have confirmed only a viewport of a complete worker result. */
  hasCompleteTree(doc: Text, tree: Tree) {
    return (
      (this.latest?.doc === doc && this.latest.tree === tree) ||
      !!this.acceptedCost(doc, tree)
    );
  }
  mountView(state: EditorState) {
    // Before the first mount a speculative state may have queued work. A
    // short or already parsed document won't request its own replacement.
    if (this.latest && this.latest.doc !== state.doc) this.destroy();
    this.viewManaged = true;
    this.mount(state);
  }
  prepareChange(state: EditorState) {
    // Headless consumers have no view update. Their long parses still start
    // in parseRequest, and switching to short text retires the worker here.
    if (!this.viewManaged && !needsBackgroundParsing(state))
      this.cancelPending();
  }
  acceptViewChange(state: EditorState) {
    if (!this.factory) return;
    if (needsBackgroundParsing(state)) this.request(state.doc);
    else this.cancelPending();
  }
  mount(state: EditorState) {
    if (
      this.factory &&
      needsBackgroundParsing(state) &&
      !syntaxTreeAvailable(state)
    ) {
      const tree = syntaxTree(state);
      // Length alone cannot distinguish a full-size placeholder. Seed the
      // request before activation so scrolling can reuse the same tree too.
      const cost = !this.latest && this.acceptedCost(state.doc, tree);
      const request = this.request(state.doc);
      if (cost) {
        request.tree = tree;
        request.cost = cost;
        request.resolve();
      }
    }
    this.activate();
  }
  activate() {
    this.active = true;
    this.pump();
  }
  parseRequest(doc: Text) {
    if (this.viewManaged && this.latest?.doc !== doc)
      return { tree: undefined, until: undefined };
    // CM carries unconsumed placeholder waits across states. Never attach
    // one while preparing a new document: it may outlive the view that
    // starts the job. Mount and doc changes schedule a parse on their own.
    const subscribe = this.active && this.latest?.doc === doc;
    const request = this.request(doc);
    return {
      tree: request.tree,
      until: subscribe ? request.promise : undefined,
    };
  }
  /** Only the strongly held result. Observing it must not enqueue a parse. */
  get retainedTree() {
    return this.latest?.tree;
  }
  snapshot() {
    const cost = this.latest?.cost;
    const accountedBytes = cost?.accountedBytes ?? 0;
    return {
      ...this.counts,
      runningCount: this.running ? 1 : 0,
      pendingCount:
        this.latest && this.latest !== this.running && !this.latest.tree
          ? 1
          : 0,
      treeBufferBytes: cost?.bufferBytes ?? 0,
      treeEstimatedObjectBytes: cost?.estimatedObjectBytes ?? 0,
      treeAccountedBytes: accountedBytes,
      activeTreeBudgetBytes: MARKDOWN_ACTIVE_TREE_BUDGET,
      totalBudgetBytes: MARKDOWN_DERIVED_TOTAL_BUDGET,
      pinnedExcessBytes: Math.max(
        0,
        accountedBytes - MARKDOWN_DERIVED_TOTAL_BUDGET
      ),
      textReferenceCount:
        (this.latest ? 1 : 0) +
        (this.running && this.running !== this.latest ? 1 : 0),
      // Already absent in the baseline; these are ownership invariants, not savings.
      retainedWireBytes: 0,
      retiredTreeBytes: 0,
    };
  }
  private releaseWorker() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = undefined;
    if (this.worker) {
      this.worker.onmessage =
        this.worker.onerror =
        this.worker.onmessageerror =
          null;
      this.worker.terminate();
      this.counts.terminated++;
      this.worker = undefined;
    }
  }
  /** A short document keeps its live View but no longer owns background work. */
  cancelPending() {
    const wakeLatest = this.latest?.resolve;
    const wakeRunning = this.running?.resolve;
    this.clearWork();
    // The language still exists. Release its old readiness wait without
    // publishing an obsolete tree; the next parse uses the short-text path.
    if (!wakeLatest && !wakeRunning) return;
    const generation = this.viewGeneration;
    queueMicrotask(() => {
      if (generation !== this.viewGeneration) return;
      wakeLatest?.();
      wakeRunning?.();
    });
  }
  destroy() {
    this.active = false;
    this.viewGeneration++;
    this.clearWork();
  }
  private clearWork() {
    // Do not wake CM's retired parse scheduler after its language field was removed.
    this.latest = this.running = undefined;
    if (this.quietTimer) clearTimeout(this.quietTimer);
    this.quietTimer = undefined;
    this.restartedSinceCompletion = false;
    this.releaseWorker();
  }
  private fail() {
    reportEditorFault(this.fault, "parser");
    this.destroy();
  }
  private pump() {
    if (
      !this.active ||
      !this.factory ||
      this.fault.fault ||
      this.running ||
      !this.latest ||
      this.latest.tree
    )
      return;
    try {
      if (!this.worker) {
        const worker = this.factory();
        this.worker = worker;
        worker.onerror = worker.onmessageerror = () => {
          if (this.active && this.worker === worker) this.fail();
        };
        worker.onmessage = (event) => {
          if (!this.active || this.worker !== worker) return;
          const running = this.running;
          if (
            !running ||
            !event.data ||
            typeof event.data !== "object" ||
            event.data.config !== MARKDOWN_GRAMMAR ||
            event.data.requestId !== running.id
          ) {
            this.fail();
            return;
          }
          if (this.timer) clearTimeout(this.timer);
          this.timer = undefined;
          this.running = undefined;
          this.counts.completed++;
          // A structured parse failure belongs to its text version, unlike a
          // worker-level error. Retired versions cannot fault newer input.
          if (running !== this.latest) {
            this.counts.staleDiscarded++;
            running.resolve();
            this.pump();
            return;
          }
          if ("error" in event.data) {
            this.fail();
            return;
          }
          try {
            if (running === this.latest) {
              running.tree = decodeMarkdownTree(event.data.tree);
              if (running.tree.length !== running.doc.length)
                throw new Error("Invalid parse length");
              // Once per accepted tree, never per key or snapshot call. The tree
              // shared with CM is counted once, not separately as latest.tree.
              running.cost = estimateMarkdownTreeCost(running.tree);
              if (typeof WeakRef !== "undefined")
                this.accepted = {
                  doc: new WeakRef(running.doc),
                  tree: new WeakRef(running.tree),
                  cost: running.cost,
                };
            }
          } catch {
            this.fail();
            return;
          }
          running.resolve();
          this.restartedSinceCompletion = false;
          this.pump();
        };
      }
      this.running = this.latest;
      this.counts.started++;
      // A hung worker is a parser fault, not a successful parse or synchronous fallback.
      this.timer = setTimeout(() => this.fail(), 30_000);
      this.worker.postMessage({
        config: MARKDOWN_GRAMMAR,
        requestId: this.running.id,
        text: this.running.doc.toString(),
      });
    } catch {
      this.fail();
    }
  }
}
export const asyncMarkdownSession = StateField.define<MarkdownParseSession>({
  create: (state) => new MarkdownParseSession(state.field(editorFaultSession)),
  update: (value, transaction) => {
    if (transaction.docChanged) value.prepareChange(transaction.state);
    return value;
  },
});
export const asyncMarkdownLifecycle = ViewPlugin.fromClass(
  class {
    private session: MarkdownParseSession;
    constructor(view: import("@codemirror/view").EditorView) {
      this.session = view.state.field(asyncMarkdownSession);
      this.session.mountView(view.state);
    }
    update(update: ViewUpdate) {
      if (update.docChanged) this.session.acceptViewChange(update.state);
    }
    destroy() {
      this.session.destroy();
    }
  }
);

export class AsyncLongLineParser extends Parser {
  constructor(private readonly synchronous: Parser) {
    super();
  }
  createParse(
    input: Input,
    fragments: readonly TreeFragment[],
    ranges: readonly { from: number; to: number }[]
  ) {
    const state = ParseContext.get()?.state;
    const session = state?.field(asyncMarkdownSession, false);
    if (!state || !session?.factory || !needsBackgroundParsing(state))
      return this.synchronous.startParse(input, fragments, ranges);
    const { tree, until } = session.parseRequest(state.doc);
    if (!tree)
      return ParseContext.getSkippingParser(until).startParse(
        input,
        fragments,
        ranges
      );
    let stopped: number | null = null;
    return {
      advance: () => tree,
      parsedPos: tree.length,
      get stoppedAt() {
        return stopped;
      },
      stopAt(position: number) {
        stopped = position;
      },
    };
  }
}
