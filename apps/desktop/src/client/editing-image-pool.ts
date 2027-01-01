import {
  localImageReference,
  MAX_IMAGE_BYTES,
  MAX_IMAGE_CACHE_BYTES,
  validLocalImageResponse,
  type LocalImageResult,
} from "../shared/local-images";

import type { ImageTransport } from "./local-images";

type Success = Extract<LocalImageResult, { ok: true }>;
export type EditingImageState =
  | { status: "loading" | "budget" | "failed" | "released" }
  | { status: "ready"; result: Success };
interface Lease {
  live: boolean;
  bytes: number;
  state: EditingImageState;
  notify: () => void;
}
interface Entry {
  key: string;
  reference: string;
  epoch: number;
  leases: Set<Lease>;
  status: "waiting" | "running" | "ready" | "budget" | "failed";
  cost: number;
  result?: Success;
}
/** Editing demand owns resources, not all references ever seen. A cancelled running
 * transport retains its slot until finally, including across asset epochs. */
export function createEditingImagePool(
  handle: string,
  transport: ImageTransport,
  scheduleRetry = (run: () => void) => {
    const timer = setTimeout(run, 120);
    return () => clearTimeout(timer);
  }
) {
  let epoch = 0,
    disposed = false,
    running = false,
    retained = 0,
    presentation = 0,
    inflight = 0;
  const entries = new Map<string, Entry>();
  // Only shared views opt in. Reserve bytes, never an old result or a reader.
  const reservations = new Map<string, number>();
  let reserved = 0;
  const used = () => retained + presentation + reserved;
  // Reservations hold admission capacity, not live image data. Every fresh
  // result is admitted with its first display. More displays can arrive later.
  const growthListeners = new Set<() => void>();
  let growthQueued = false;
  function notifyGrowth() {
    if (growthQueued || !growthListeners.size) return;
    growthQueued = true;
    queueMicrotask(() => {
      growthQueued = false;
      for (const listener of growthListeners) listener();
    });
  }
  function takeReservation(key: string) {
    const bytes = reservations.get(key);
    if (!bytes) return 0;
    reservations.delete(key);
    reserved -= bytes;
    return bytes;
  }
  function cancelReservation(key: string) {
    if (takeReservation(key)) capacity();
  }
  const pending = new Set<Entry>(),
    budgetBlocked = new Map<Entry, { cost: number; release: number }>(),
    displayBlocked = new Set<Entry>();
  // A rejected result can shrink on disk. Use its old size as a hint for
  // immediate admission, never as a permanent reason to skip a fresh read.
  let deferred = new Set<Entry>();
  let release = 0;
  let cancelRetry: (() => void) | undefined;
  let dequeued = 0,
    capacityVisited = 0,
    capacityQueued = false;
  const publish = (lease: Lease, state: EditingImageState) => {
    lease.state = state;
    queueMicrotask(() => {
      if (lease.live) lease.notify();
    });
  };
  const alive = (entry: Entry) =>
    !disposed &&
    entry.epoch === epoch &&
    entries.get(entry.key) === entry &&
    entry.leases.size > 0;
  function display(entry: Entry) {
    if (!entry.result) return;
    displayBlocked.delete(entry);
    for (const lease of entry.leases) {
      if (lease.bytes) continue;
      const bytes = entry.result.width * entry.result.height * 4;
      if (used() + bytes <= MAX_IMAGE_CACHE_BYTES) {
        lease.bytes = bytes;
        presentation += bytes;
        notifyGrowth();
        publish(lease, { status: "ready", result: entry.result });
      } else {
        displayBlocked.add(entry);
        publish(lease, { status: "budget" });
      }
    }
  }
  function forgetRetry(entry: Entry) {
    budgetBlocked.delete(entry);
    if (deferred.delete(entry) && !deferred.size) {
      cancelRetry?.();
      cancelRetry = undefined;
      deferred = new Set();
    }
  }
  function retry(entry: Entry) {
    entry.status = "waiting";
    pending.add(entry);
  }
  function capacity() {
    release++;
    if (capacityQueued) return;
    capacityQueued = true;
    queueMicrotask(() => {
      capacityQueued = false;
      if (disposed) return;
      // Snapshot because display may remove/re-add the still blocked entry.
      for (const entry of [...displayBlocked]) {
        capacityVisited++;
        display(entry);
      }
      for (const [entry, rejection] of budgetBlocked) {
        capacityVisited++;
        // A pending response may have already observed this release before
        // this microtask ran. Only retry after *another* real release.
        if (rejection.release === release) continue;
        if (used() + rejection.cost <= MAX_IMAGE_CACHE_BYTES) {
          forgetRetry(entry);
          retry(entry);
        } else deferred.add(entry);
      }
      if (deferred.size && !cancelRetry) {
        // One trailing check per burst, without postponing it on every release.
        // Entries blocked after the release do not belong to this batch.
        const batch = deferred;
        cancelRetry = scheduleRetry(() => {
          if (batch !== deferred) return;
          deferred = new Set();
          cancelRetry = undefined;
          for (const entry of batch) {
            budgetBlocked.delete(entry);
            retry(entry);
          }
          pump();
        });
      }
      pump();
    });
  }
  async function read(entry: Entry) {
    const requestId = crypto.randomUUID();
    try {
      const value = await transport({
        protocolVersion: 1,
        requestId,
        handle,
        reference: entry.reference,
      });
      if (!alive(entry)) return;
      if (
        !validLocalImageResponse(value) ||
        value.requestId !== requestId ||
        !value.ok
      ) {
        cancelReservation(entry.key);
        entry.status = "failed";
        for (const lease of entry.leases) publish(lease, { status: "failed" });
        return;
      }
      const pixels = value.width * value.height * 4;
      const cost = value.data.length * 2 + pixels;
      // Never retain an image that cannot display even its first occurrence.
      // Otherwise two invisible cached results can permanently block each other.
      const admission = cost + pixels;
      // Spend only this reference's reservation on the fresh response.
      const before = used();
      const credit = takeReservation(entry.key);
      if (used() + admission > MAX_IMAGE_CACHE_BYTES) {
        if (credit) capacity();
        entry.status = "budget";
        budgetBlocked.set(entry, { cost: admission, release });
        for (const lease of entry.leases) publish(lease, { status: "budget" });
        return;
      }
      entry.result = value;
      entry.cost = cost;
      retained += cost;
      entry.status = "ready";
      display(entry);
      if (used() < before) capacity();
    } catch {
      if (alive(entry)) {
        cancelReservation(entry.key);
        entry.status = "failed";
        for (const lease of entry.leases) publish(lease, { status: "failed" });
      }
    } finally {
      running = false;
      inflight = 0;
      queueMicrotask(pump);
    }
  }
  function pump() {
    if (disposed || running) return;
    // Insertion-ordered Set is an O(1) dequeue/cancel FIFO of live demand only.
    // Completed/failed entries are never rescanned when selecting the next item.
    const entry = pending.values().next().value;
    if (entry) {
      pending.delete(entry);
      dequeued++;
      entry.status = "running";
      running = true;
      inflight = Math.ceil(MAX_IMAGE_BYTES / 3) * 4 * 2;
      void read(entry);
    }
  }
  let invalidating = false;
  function invalidate() {
    if (invalidating) return;
    invalidating = true;
    let failed = false,
      failure: unknown;
    epoch++;
    for (const entry of entries.values()) {
      for (const lease of entry.leases) {
        lease.live = false;
        lease.state = { status: "released" };
        try {
          lease.notify();
        } catch (error) {
          failed = true;
          failure = error;
        }
        lease.bytes = 0;
      }
      entry.leases.clear();
      entry.result = undefined;
      entry.cost = 0;
    }
    entries.clear();
    pending.clear();
    budgetBlocked.clear();
    cancelRetry?.();
    cancelRetry = undefined;
    deferred = new Set();
    displayBlocked.clear();
    reservations.clear();
    reserved = retained = presentation = 0;
    invalidating = false;
    if (failed) throw failure;
  }
  return {
    acquire(reference: string, notify: () => void) {
      const key = localImageReference(reference);
      if (disposed || invalidating || key === null) return null;
      let entry = entries.get(key);
      if (!entry) {
        entry = {
          key,
          reference,
          epoch,
          leases: new Set(),
          status: "waiting",
          cost: 0,
        };
        entries.set(key, entry);
        pending.add(entry);
      }
      const lease: Lease = {
        live: true,
        bytes: 0,
        state: {
          status:
            entry.status === "failed"
              ? "failed"
              : entry.status === "budget"
                ? "budget"
                : "loading",
        },
        notify,
      };
      entry.leases.add(lease);
      if (entry.status === "ready") display(entry);
      pump();
      return {
        getSnapshot: () => lease.state,
        release(forEdit?: () => boolean) {
          if (!lease.live) return;
          lease.live = false;
          lease.state = { status: "released" };
          try {
            lease.notify();
          } finally {
            const before = used();
            entry.leases.delete(lease);
            presentation -= lease.bytes;
            const reserve =
              (lease.bytes || reservations.has(key)) && forEdit?.();
            lease.bytes = 0;
            if (!entry.leases.size) {
              pending.delete(entry);
              forgetRetry(entry);
              displayBlocked.delete(entry);
              if (entries.get(key) === entry) entries.delete(key);
              retained -= entry.cost;
              entry.cost = 0;
              entry.result = undefined;
            }
            if (reserve && used() < before) {
              const freed = before - used();
              reservations.set(key, (reservations.get(key) ?? 0) + freed);
              reserved += freed;
            }
            if (used() < before) capacity();
            else pump();
          }
        },
      };
    },
    invalidate,
    dispose() {
      if (disposed) return;
      disposed = true;
      growthListeners.clear();
      invalidate();
    },
    remainingLiveBytes: () => MAX_IMAGE_CACHE_BYTES - retained - presentation,
    onGrowth: (listener: () => void) => {
      if (!disposed) growthListeners.add(listener);
      return () => growthListeners.delete(listener);
    },
    cancelReservation,
    hasReservation: (key: string) => reservations.has(key),
    reservedBytes: () => reserved,
    diagnostics: () => ({
      entries: entries.size,
      retained,
      presentation,
      inflight,
      running,
    }),
    scheduling: () => ({ dequeued, waiting: pending.size, capacityVisited }),
  };
}
export type EditingImagePool = ReturnType<typeof createEditingImagePool>;
export type EditingImageLease = NonNullable<
  ReturnType<EditingImagePool["acquire"]>
>;
