import { PACKAGED_READER_SNAPSHOT_URL } from "../../security/reader-policy";
import { PACKAGED_VIEW_URL } from "../../security/shell-policy";
import type { Command } from "../../shared/commands";
import { MAX_IMAGE_CACHE_BYTES } from "../../shared/local-images";
import { perfRecord, perfUuid } from "../../shared/perf-lab";
import { readerImageSnapshotCost, readerImageSnapshotDeliveryScript } from "../../shared/reader-image-snapshot";
import { READER_FENCE_NUMBERS_EVENT, prepareReaderBufferSnapshotDelivery, readerSnapshotDeliveryScript, readerSnapshotOwnValue } from "../../shared/reader-snapshot";
import type { BufferReadingSnapshotSource, OpenReadingSnapshotResponse, ReadingSnapshotSource } from "../../shared/rpc";
import { hashPattern } from "../../shared/save-content";
import type { ReadingSnapshotImageRead, TrustedDocumentService } from "../documents";

interface ReaderWindow {
  on(name: "focus" | "blur" | "close", listener: () => void): void;
  show(): void;
  requestClose(): void;
  close(): void;
}

interface MainWindow {
  url: string | null;
  on(name: "focus" | "blur", listener: () => void): void;
  activate(): void;
}

interface SnapshotReaderWindow extends ReaderWindow {
  url: string | null;
  webview: {
    url: string | null;
    isRemoved: boolean;
    on(name: "dom-ready" | "did-commit-navigation", listener: (event: unknown) => void): void;
    executeJavascript(script: string): void;
  };
}

interface SnapshotDependencies {
  capture(source: ReadingSnapshotSource, current: () => boolean, options?: { includeImage: true }):
    ReturnType<TrustedDocumentService["captureReadingSnapshot"]>;
  captureImageProof?(this: void, source: ReadingSnapshotSource, current: () => boolean):
    ReturnType<TrustedDocumentService["captureReadingImageProof"]>;
  candidate?(this: void, base64: string, signal: AbortSignal): Promise<readonly string[]>;
  open(): SnapshotReaderWindow;
  timeoutMs?: number;
  imageTimeoutMs?: number;
}

const SNAPSHOT_TIMEOUT_MS = 5_000;
interface SnapshotReceipt {
  script: string;
  current(): boolean;
  image?: { deliveryId: string; base64: string; read: ReadingSnapshotImageRead };
}
interface PendingSnapshot {
  settle(response: OpenReadingSnapshotResponse): void;
  receipt?: SnapshotReceipt;
  child?: SnapshotReaderWindow;
}

type SnapshotPreparation = { ok: true; receipt: Omit<SnapshotReceipt, "script"> & { script: string | undefined } } |
  Extract<OpenReadingSnapshotResponse, { ok: false }>;

function snapshotSource(input: unknown): ReadingSnapshotSource | undefined {
  try {
    if (!perfRecord(input) || Reflect.ownKeys(input).length !== 4) return undefined;
    const handle = readerSnapshotOwnValue(input, "handle");
    const documentId = readerSnapshotOwnValue(input, "documentId");
    const expectedRevision = readerSnapshotOwnValue(input, "expectedRevision");
    const expectedHash = readerSnapshotOwnValue(input, "expectedHash");
    if (
      !perfUuid(handle) || handle.length !== 36 ||
      !perfUuid(documentId) || documentId.length !== 36 ||
      typeof expectedRevision !== "number" || !Number.isSafeInteger(expectedRevision) ||
      expectedRevision < 1 || typeof expectedHash !== "string" ||
      expectedHash.length !== 64 || !hashPattern.test(expectedHash)
    ) return undefined;
    return { handle, documentId, expectedRevision, expectedHash };
  } catch {
    return undefined;
  }
}

function bufferSnapshotSource(input: unknown): BufferReadingSnapshotSource | undefined {
  try {
    if (!perfRecord(input) || readerSnapshotOwnValue(input, "kind") !== "buffer") return undefined;
    const fields = Reflect.ownKeys(input).length;
    const data = readerSnapshotOwnValue(input, "data");
    if (typeof data !== "string") return undefined;
    if (fields === 2) return { kind: "buffer", data };
    if (fields !== 3) return undefined;
    const source = snapshotSource(readerSnapshotOwnValue(input, "source"));
    return source ? { kind: "buffer", data, source } : undefined;
  } catch {
    return undefined;
  }
}

function isReadyAt(event: unknown, url: string): boolean {
  return perfRecord(event) && perfRecord(event.data) && event.data.detail === url;
}

function isSnapshotWindow(child: SnapshotReaderWindow): boolean {
  return child.url === PACKAGED_READER_SNAPSHOT_URL &&
    child.webview.url === PACKAGED_READER_SNAPSHOT_URL && !child.webview.isRemoved;
}

export function createReaderLab(
  open?: () => ReaderWindow,
  snapshot?: SnapshotDependencies,
  onReaderCloseAvailability?: (available: boolean) => void,
) {
  let reader: ReaderWindow | undefined;
  let numberTarget: SnapshotReaderWindow | undefined;
  let fenceNumbers = false;
  const numberScript = () =>
    `window.dispatchEvent(new CustomEvent("${READER_FENCE_NUMBERS_EVENT}",{detail:${fenceNumbers ? "true" : "false"}}));`;
  const notifyNumbers = () => {
    const child = numberTarget;
    if (!child || disposed || reader !== child || readyMain?.url !== PACKAGED_VIEW_URL) return;
    try {
      if (isSnapshotWindow(child)) child.webview.executeJavascript(numberScript());
    } catch {
      console.warn("Reader line number update unavailable");
    }
  };
  let pending: PendingSnapshot | undefined;
  let capturing: PendingSnapshot | undefined;
  let provingDraftImage = false;
  let deliveringImage: { child: SnapshotReaderWindow; retire(): void } | undefined;
  let readyMain: MainWindow | undefined;
  let attempted = false;
  let disposed = false;
  let suspensions = 0;
  let owner: "main" | "opening" | "reader" | "unknown" = "main";
  let closeAvailable = false;
  const retireImage = (child?: ReaderWindow) => {
    if (deliveringImage && (!child || deliveringImage.child === child)) deliveringImage.retire();
  };
  const deliverImage = (child: SnapshotReaderWindow, { deliveryId, base64, read }: NonNullable<SnapshotReceipt["image"]>, ready: () => boolean) => {
    const candidate = snapshot?.candidate;
    if (!candidate || !ready() || reader !== child || !isSnapshotWindow(child)) return;
    const abort = new AbortController();
    const ticket = {
      child,
      retire(this: void) {
        if (deliveringImage !== ticket) return;
        deliveringImage = undefined;
        clearTimeout(timer);
        abort.abort();
      },
    };
    const timer = setTimeout(ticket.retire, snapshot?.imageTimeoutMs ?? SNAPSHOT_TIMEOUT_MS);
    deliveringImage = ticket;
    const current = () => deliveringImage === ticket && ready() && reader === child && isSnapshotWindow(child);
    void Promise.resolve().then(() => current() ? candidate(base64, abort.signal) : []).then(async references => {
      let remaining = MAX_IMAGE_CACHE_BYTES;
      for (const slot of [0, 1] as const) {
        const reference = references[slot];
        if (!reference || !current()) return;
        const result = await read(slot, reference, current);
        if (!current() || (result.ok ? !result.sourceCurrent() : result.error === "STALE")) return;
        const envelope = { protocolVersion: 1, deliveryId, slot } as const;
        if (result.ok) {
          const { mime, width, height, data } = result;
          const cost = readerImageSnapshotCost(data, width, height);
          const script = cost <= remaining
            ? readerImageSnapshotDeliveryScript({ ...envelope, status: "image", mime, width, height, data }, deliveryId)
            : undefined;
          if (script && result.current()) {
            if (!current()) return;
            child.webview.executeJavascript(script);
            remaining -= cost;
            continue;
          }
          if (!result.sourceCurrent()) return;
        }
        const unavailable = readerImageSnapshotDeliveryScript({ ...envelope, status: "unavailable" }, deliveryId);
        if (!unavailable || !current()) return;
        child.webview.executeJavascript(unavailable);
      }
    }).catch(() => { /* A failed image never changes the submitted body. */ }).finally(ticket.retire);
    return current;
  };
  const syncCloseAvailability = () => {
    const available = !disposed && owner === "reader" && reader !== undefined;
    if (available === closeAvailable) return;
    closeAvailable = available;
    onReaderCloseAvailability?.(available);
  };
  const setOwner = (next: typeof owner) => {
    owner = next;
    syncCloseAvailability();
  };
  const requestReaderClose = () => {
    retireImage(reader);
    numberTarget = undefined;
    try {
      reader?.requestClose();
    } catch {
      console.warn("Reader lab window could not close");
    }
  };
  const attachReader = (child: ReaderWindow, onClose?: () => void): void => {
    reader = child;
    child.on("close", () => {
      if (reader !== child) return;
      retireImage(child);
      numberTarget = undefined;
      reader = undefined;
      setOwner("main");
      onClose?.();
    });
    child.on("focus", () => {
      if (reader === child) setOwner("reader");
    });
    child.on("blur", () => {
      if (reader === child && owner === "reader") setOwner("unknown");
    });
  };
  const cancelPending = (): void =>
    pending?.settle({ ok: false, error: "CANCELLED" });

  return {
    setFenceNumbers(enabled: boolean) {
      if (disposed || typeof enabled !== "boolean") return;
      fenceNumbers = enabled;
      notifyNumbers();
    },
    bindMain(main: MainWindow): void {
      main.on("focus", () => {
        if (owner !== "opening") setOwner("main");
      });
      main.on("blur", () => {
        if (reader && owner === "main") setOwner("unknown");
      });
    },
    openAfterMainReady(main: MainWindow, event?: unknown): void {
      if (disposed || main.url !== PACKAGED_VIEW_URL) return;
      if (snapshot && isReadyAt(event, PACKAGED_VIEW_URL)) readyMain = main;
      if (!open || attempted) return;
      attempted = true;
      setOwner("opening");
      try {
        const child = open();
        attachReader(child);
        child.show();
      } catch {
        console.warn("Reader lab window could not open");
        if (reader) requestReaderClose();
        else setOwner("main");
      }
    },
    retireMainReady(main: MainWindow): void {
      if (readyMain !== main) return;
      readyMain = undefined;
      numberTarget = undefined;
      cancelPending();
      retireImage();
    },
    suspendSnapshots(): () => void {
      suspensions += 1;
      cancelPending();
      retireImage();
      return () => { suspensions -= 1; };
    },
    async openReadingSnapshot(input: unknown, main: MainWindow): Promise<OpenReadingSnapshotResponse> {
      const ready = () => !disposed && suspensions === 0 &&
        readyMain === main && main.url === PACKAGED_VIEW_URL;
      if (!snapshot || !ready()) return { ok: false, error: "UNAVAILABLE" };
      const source = bufferSnapshotSource(input) ?? snapshotSource(input);
      if (!source) return { ok: false, error: "INVALID_REQUEST" };
      if (pending || capturing || reader) return { ok: false, error: "BUSY" };

      const completion = Promise.withResolvers<OpenReadingSnapshotResponse>();
      const token: PendingSnapshot = {
        settle(response) {
          if (pending !== token) return;
          pending = undefined;
          token.receipt = undefined;
          clearTimeout(timer);
          if (!response.ok && token.child && reader === token.child) requestReaderClose();
          token.child = undefined;
          completion.resolve(response);
        },
      };
      const current = () => pending === token && ready();
      const timer = setTimeout(() => token.settle({ ok: false, error: "UNAVAILABLE" }),
        snapshot.timeoutMs ?? SNAPSHOT_TIMEOUT_MS);
      pending = token;
      let proofCurrent = () => current() &&
        (!token.child || reader === token.child);
      let draft: SnapshotPreparation | undefined;
      if ("kind" in source) {
        const captureImageProof = snapshot.captureImageProof;
        const requestedImageId = source.source && snapshot.candidate && captureImageProof && !provingDraftImage
          ? crypto.randomUUID() : undefined;
        const prepared = prepareReaderBufferSnapshotDelivery(source.data, requestedImageId);
        if (!prepared) {
          token.settle({ ok: false, error: "INVALID_REQUEST" });
          return completion.promise;
        }
        let image: SnapshotReceipt["image"];
        if (prepared.deliveryId && source.source && captureImageProof) {
          const savedSource = source.source;
          // Begin binding the grant before yielding and keep the seat until I/O settles.
          const proof = (async () => {
            provingDraftImage = true;
            try {
              return await captureImageProof(savedSource, () => proofCurrent());
            } catch {
              return undefined;
            } finally {
              provingDraftImage = false;
            }
          })();
          image = {
            deliveryId: prepared.deliveryId,
            base64: source.data,
            async read(slot, reference, childCurrent) {
              const read = await proof;
              if (!read || !childCurrent()) return { ok: false, error: "STALE" };
              return read(slot, reference, childCurrent);
            },
          };
        }
        draft = { ok: true, receipt: { script: prepared.script, current, image } };
      }
      // A timeout retires the ticket, but cannot preempt a descriptor read.
      // Keep the capture seat until that work has settled.
      capturing = token;
      const finishCapture = () => { if (capturing === token) capturing = undefined; };
      void Promise.resolve().then(async (): Promise<SnapshotPreparation | undefined> => {
        if (!current()) return;
        if ("kind" in source) return draft;
        const capture = await snapshot.capture(source, current, snapshot.candidate ? { includeImage: true } : undefined);
        if (!current()) return;
        if (!capture.ok) return capture;
        const image = snapshot.candidate && capture.readImage
          ? { deliveryId: crypto.randomUUID(), base64: capture.base64, read: capture.readImage }
          : undefined;
        const script = readerSnapshotDeliveryScript(capture.base64, image?.deliveryId);
        return { ok: true, receipt: { script, current: capture.current, image } };
      }).then((prepared) => {
        finishCapture();
        if (!current()) return;
        if (!prepared?.ok) {
          token.settle(prepared ?? { ok: false, error: "CANCELLED" });
          return;
        }
        const receipt = prepared.receipt;
        if (!receipt.current()) {
          token.settle({ ok: false, error: "CANCELLED" });
          return;
        }
        if (receipt.script === undefined) {
          token.settle({ ok: false, error: "UNAVAILABLE" });
          return;
        }
        token.receipt = { ...receipt, script: receipt.script };
        setOwner("opening");
        const child = snapshot.open();
        token.child = child;
        attachReader(child, () => token.settle({ ok: false, error: "CANCELLED" }));
        let bodySubmitted = false;
        let childNavigated = false;
        child.webview.on("did-commit-navigation", () => {
          if (bodySubmitted) childNavigated = true;
          if (numberTarget === child) numberTarget = undefined;
          retireImage(child);
        });
        child.webview.on("dom-ready", (event) => {
          if (!current() || reader !== child || !isReadyAt(event, PACKAGED_READER_SNAPSHOT_URL)) return;
          const receipt = token.receipt;
          if (!receipt) return;
          token.receipt = undefined;
          try {
            if (!receipt.current()) {
              token.settle({ ok: false, error: "CANCELLED" });
              return;
            }
            if (!isSnapshotWindow(child)) {
              token.settle({ ok: false, error: "UNAVAILABLE" });
              return;
            }
            bodySubmitted = true;
            numberTarget = child;
            // Keep one native call after the final snapshot check. A separate
            // preference delivery can re-enter window lifecycle handlers.
            child.webview.executeJavascript(fenceNumbers ? receipt.script + numberScript() : receipt.script);
            if (!current() || childNavigated || reader !== child || !isSnapshotWindow(child)) {
              token.settle({ ok: false, error: "CANCELLED" });
              return;
            }
            child.show();
            if (!current()) return;
            token.settle({ ok: true, submitted: true });
            if (receipt.image) {
              proofCurrent = deliverImage(child, receipt.image, () => ready() && !childNavigated) ?? (() => false);
            }
          } catch {
            token.settle({ ok: false, error: "UNAVAILABLE" });
          }
        });
      }).catch(() => {
        finishCapture();
        if (!reader) setOwner("main");
        token.settle({ ok: false, error: "UNAVAILABLE" });
      });
      return completion.promise;
    },
    interceptMenu(command: Command): boolean {
      if (owner === "main") return false;
      if (closeAvailable && command.type === "closeDocument")
        requestReaderClose();
      return true;
    },
    activateMainForDiscard(main: MainWindow): void {
      if (reader && owner !== "main") {
        try {
          main.activate();
        } catch {
          // Activation is best effort; still ask the main renderer to guard quit.
          console.warn("Reader lab could not activate main window");
        }
      }
    },
    dispose(): void {
      disposed = true;
      numberTarget = undefined;
      syncCloseAvailability();
      attempted = true;
      readyMain = undefined;
      cancelPending();
      retireImage();
      reader?.close();
    },
  };
}
