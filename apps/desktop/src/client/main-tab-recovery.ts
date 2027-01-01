import {
  validMainTabRecoveryRequest,
  validMainTabRecoveryResponse,
  type MainTabRecoveryRequest,
  type MainTabRecoveryResponse,
} from "../shared/main-tab-recovery";

import type { createDocumentController, PrimaryTabLastClose } from "./documents";
import type { createFolderWorkspace, WorkspaceSelectionReceipt } from "./workspace";

type Documents = Pick<ReturnType<typeof createDocumentController>,
  "canRestorePrimaryTab" | "waitingForStartupPicker" | "adoptRecoveredPrimaryTab" | "adoptRecoveredPrimaryGroup" | "runWorkspaceAction" | "subscribe">;
type Folders = Pick<ReturnType<typeof createFolderWorkspace>, "getSnapshot" | "select" | "selectWithReceipt" | "subscribe">;
interface Intent { cancel?: () => void }
type RootParticipant = Extract<MainTabRecoveryRequest, { op: "open-multi" }>["roots"][number];
interface Collection {
  pending?: {
    progress: Extract<MainTabRecoveryResponse, {status: "pending"}>;
    cancel: () => void;
  };
  roots: RootParticipant[];
  selecting: boolean;
  adoptingSingle: boolean;
  stop: () => void;
}
interface AdoptionSettlement {
  targets: readonly Target[];
  pending: boolean;
  result: Promise<boolean>;
}
type Target = Pick<PrimaryTabLastClose, "documentId" | "handle">;

/** The existing folder selection succeeds independently of optional tab recovery. */
export function createMainTabRecovery(
  documents: Documents,
  folders: Folders,
  send: (request: MainTabRecoveryRequest) => Promise<unknown>,
  available: () => boolean,
) {
  let collection: Collection | undefined;
  let active: Intent | undefined;
  let previousCleanup: Promise<boolean> | undefined;
  let adoption: AdoptionSettlement | undefined;
  const matchingAdoption = ({ documentId, handle }: Target) =>
    adoption?.targets.some((target) => target.documentId === documentId && target.handle === handle) ? adoption : undefined;

  function stopAttempt() {
    const previous = active;
    active = undefined;
    previous?.cancel?.();
  }
  function stopCollection() {
    const previous = collection;
    collection = undefined;
    previous?.pending?.cancel();
    previous?.stop();
  }
  function cancel() {
    stopCollection();
    stopAttempt();
  }

  function rootsCurrent(gathered: Collection) {
    const workspace = folders.getSnapshot();
    const additional = workspace.roots.length - gathered.roots.length;
    return !workspace.error && (additional === 0 || (gathered.selecting && additional === 1)) &&
      gathered.roots.every(({ root, generation }) => workspace.roots.some((item) =>
        item.handle === root && item.generation === generation && (item.status === "complete" || item.status === "scanning")));
  }
  function beginCollection() {
    const check = () => {
      if (collection !== gathered) return;
      if (!available() || !rootsCurrent(gathered)) return cancel();
      if (gathered.adoptingSingle || documents.canRestorePrimaryTab()) return;
      // A paused collection has no in-flight delivery. Preserve it while the
      // ordinary picker is open, but never let an old read resume afterwards.
      if (documents.waitingForStartupPicker() && !gathered.selecting) {
        stopAttempt();
        if (gathered.roots.length || gathered.pending) return;
      }
      cancel();
    };
    const offFolders = folders.subscribe(check);
    const offDocuments = documents.subscribe(check);
    const gathered: Collection = {
      roots: [], selecting: false, adoptingSingle: false,
      stop() { offFolders(); offDocuments(); },
    };
    collection = gathered;
    return gathered;
  }

  function waitForScan(intent: Intent, current: () => boolean) {
    return new Promise<boolean>((resolve) => {
      let finished = false;
      const finish = (complete: boolean) => {
        if (finished) return;
        finished = true;
        intent.cancel = undefined;
        offFolders();
        resolve(complete);
      };
      const check = () => {
        if (!current() || !documents.canRestorePrimaryTab()) { finish(false); return; }
        if (folders.getSnapshot().roots.every(root => root.status === "complete")) finish(true);
      };
      const offFolders = folders.subscribe(check);
      intent.cancel = () => finish(false);
      check();
    });
  }

  async function recover(intent: Intent, gathered: Collection, current: () => boolean, mixed = false, total = 1) {
    const pending = gathered.pending?.progress;
    const stepped = total > 1;
    const requestId = pending?.requestId ?? crypto.randomUUID();
    const envelope = { protocolVersion: 1, requestId } as const;
    const multi = gathered.roots.length > 1;
    const standalone = gathered.roots.length === 0;
    const open = pending
      ? { ...envelope, op: "continue", step: pending.step } as const
      : stepped
      ? { ...envelope, op: "open-stepped", roots: [...gathered.roots], total } as const
      : mixed
      ? { ...envelope, op: "open-mixed", roots: [...gathered.roots] } as const
      : standalone
      ? { ...envelope, op: "open-standalone" } as const
      : multi
      ? { ...envelope, op: "open-multi", roots: [...gathered.roots] } as const
      : { ...envelope, op: "open", ...gathered.roots[0] } as const;
    if (!validMainTabRecoveryRequest(open) || !current() || !documents.canRestorePrimaryTab()) return;
    gathered.pending = undefined;
    let finishing: Promise<unknown> | undefined;
    const finish = (adopted: boolean) => {
      if (!finishing) {
        const acknowledge = () => send({ ...envelope, op: "finish", adopted });
        // A lost cleanup reply must not permanently disable the next picker.
        // Retry only the same idempotent cancellation, never an unknown release.
        finishing = Promise.resolve().then(acknowledge)
          .catch(() => !adopted && (standalone || mixed || current()) ? acknowledge() : undefined)
          .catch(() => undefined);
        if (!adopted) previousCleanup = finishing.then(isFinished);
      }
      return finishing;
    };
    const isFinished = (reply: unknown) => validMainTabRecoveryResponse(reply, requestId) && reply.status === "finished";
    intent.cancel = () => { void finish(false); };
    const eligible = () => !finishing && current() && documents.canRestorePrimaryTab();
    async function groupItem(index: number, independent: boolean) {
      if (!eligible()) return;
      const item = await send({ ...envelope, op: "group-item", index });
      if (eligible() && validMainTabRecoveryResponse(item, requestId, independent ? "standalone-item" : false) &&
          item.status === "group-item" && item.index === index)
        return item;
    }
    const registerAdoption = (items: readonly Target[]) => {
      intent.cancel = undefined;
      stopCollection();
      const result = finish(true).then((acknowledgement) => {
        ticket.pending = false;
        return isFinished(acknowledgement);
      });
      const targets = items.map(({ documentId, handle }) => ({ documentId, handle }));
      const ticket = { targets, pending: true, result };
      adoption = ticket;
    };
    let adopted = false;
    try {
      const reply = await send(open);
      if (!eligible() || !validMainTabRecoveryResponse(reply, requestId, stepped ? "stepped" : mixed ? "mixed" : standalone)) return;
      if (reply.status === "pending") {
        if (reply.total !== total || reply.step !== (pending?.step ?? 0) + 1 ||
            reply.selected !== (pending?.selected ?? 0) + (reply.reason ? 0 : 1)) return;
        gathered.pending = { progress: reply, cancel: () => { void finish(false); } };
        return "pending" as const;
      }
      if ((standalone || mixed) && reply.status === "cancelled") return "cancelled" as const;
      if (reply.status === "ready" && !multi) {
        gathered.adoptingSingle = true;
        adopted = await documents.adoptRecoveredPrimaryTab(reply.snapshot, reply.mode, reply.pinned, current,
          () => registerAdoption([reply.snapshot]), reply.viewport, standalone);
      } else if ((!standalone || stepped) && reply.status === "group") {
        const indices = reply.standaloneIndices ?? (reply.standaloneIndex === undefined ? [] : [reply.standaloneIndex]);
        if (stepped && (indices.length !== total || pending?.selected !== total - 1 ||
            (standalone ? reply.count !== total : reply.count < total + gathered.roots.length))) return;
        adopted = await documents.adoptRecoveredPrimaryGroup(reply.count, reply.activeIndex,
          index => groupItem(index, indices.includes(index)),
          () => !finishing && current(), registerAdoption, indices);
      }
      if (adopted) return "restored" as const;
    } finally {
      gathered.adoptingSingle = false;
      intent.cancel = undefined;
      if (!gathered.pending) await finish(adopted);
    }
  }

  function canReselectStandalone(expectedRoots = 0) {
    const workspace = folders.getSnapshot();
    if (active || !available() || !documents.canRestorePrimaryTab() || workspace.busy ||
        workspace.error || workspace.roots.length !== expectedRoots) return false;
    return expectedRoots === 0 ? !collection || !!collection.pending : !!collection && !collection.selecting &&
      rootsCurrent(collection) && workspace.roots.every(root => root.status === "complete");
  }
  return {
    cancel,
    canReselectStandalone,
    fileProgress() {
      return collection?.pending?.progress;
    },
    async reselectStandalone(expectedRoots = 0, total = 1) {
      if (!canReselectStandalone(expectedRoots)) return;
      const gathered = collection ?? beginCollection();
      const intent: Intent = {};
      active = intent;
      const current = () => active === intent && collection === gathered && available() &&
        !folders.getSnapshot().busy && rootsCurrent(gathered);
      try {
        if (previousCleanup && !(await previousCleanup)) return;
        if (gathered.pending && gathered.pending.progress.total !== total) {
          gathered.pending.cancel();
          gathered.pending = undefined;
          return;
        }
        return await recover(intent, gathered, current, expectedRoots > 0, total);
      } catch {
        return;
      } finally {
        if (active === intent) active = undefined;
        if (collection === gathered && !expectedRoots && !gathered.pending) stopCollection();
      }
    },
    settlementForRecord(this: void, target: Target) {
      const matching = matchingAdoption(target);
      return matching?.pending ? matching.result : undefined;
    },
    settlementForClose(this: void, close: PrimaryTabLastClose) {
      const matching = matchingAdoption(close);
      if (!matching) return;
      adoption = undefined;
      return matching.result;
    },
    async reselect(expectedRootId: string, expectedPath?: string) {
      if (folders.getSnapshot().busy || collection?.selecting) return;
      try {
        if (!available() || !documents.canRestorePrimaryTab() || (!collection && folders.getSnapshot().roots.length)) {
          cancel();
          await documents.runWorkspaceAction(folders.select);
          return;
        }
        const gathered = collection ?? beginCollection();
        stopAttempt();
        gathered.pending?.cancel();
        gathered.pending = undefined;
        let selected: WorkspaceSelectionReceipt | undefined;
        gathered.selecting = true;
        try {
          await documents.runWorkspaceAction(async () => { selected = await folders.selectWithReceipt(); });
        } finally { gathered.selecting = false; }
        if (collection !== gathered) return;
        if (!selected) {
          if (!rootsCurrent(gathered)) cancel();
          else if (!gathered.roots.length) stopCollection();
          return;
        }
        const root = folders.getSnapshot().roots.find(root => root.handle === selected?.handle);
        if (!selected.current() || !root || (expectedPath !== undefined && root.displayPath !== expectedPath) ||
            gathered.roots.some(candidate => candidate.expectedRootId === expectedRootId)) { cancel(); return; }
        gathered.roots.push({ root: selected.handle, generation: selected.generation, expectedRootId });
        if (!rootsCurrent(gathered)) { cancel(); return; }
        const intent: Intent = {};
        active = intent;
        const current = () => active === intent && collection === gathered && available() && rootsCurrent(gathered);
        try {
          if (!(await waitForScan(intent, current))) return;
          if (previousCleanup && !(await previousCleanup)) return;
          if (current()) await recover(intent, gathered, current);
        } finally {
          if (active === intent) active = undefined;
        }
      } catch {
        // An optional recovery does not change the outcome of joining the directory.
      }
    },
  };
}
