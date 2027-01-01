import type { FenceLanguage, FenceRows } from "./fence-protocol";
import {
  createFenceWorkerClient,
  type FenceWorker,
} from "./fence-worker-client";

export type FenceOutcome = FenceRows | null | "deferred";
export interface FenceJob {
  texts: string[];
  languages: FenceLanguage[];
  readonly live: (() => boolean) | undefined;
  settle: (result: FenceOutcome) => void;
}
export interface FenceClient {
  start(job: FenceJob): void;
  cancel(dispose: boolean): void;
  onSpace?(notify: () => void): void;
}

function run(
  client: ReturnType<typeof createFenceWorkerClient>,
  job: FenceJob,
  finish: FenceJob["settle"]
) {
  client.run(
    job.texts,
    (_, rows) => finish(rows),
    job.languages,
    () => finish(null)
  );
}

export function directFenceClient(factory: () => FenceWorker): FenceClient {
  const client = createFenceWorkerClient(factory);
  return {
    start: (job) => run(client, job, job.settle),
    cancel: client.cancel,
  };
}

// One lane per module, one lease per interested view. The timeout belongs
// to the running Worker only. Waiting or yielding never spends a retry.
export function sharedFenceQueue(
  factory: () => FenceWorker,
  capacity: number,
  focus: { active?: object }
) {
  const client = createFenceWorkerClient(factory);
  const queue = new Map<object, FenceJob>();
  // One notification per lease, not another queue of Worker requests.
  const listeners = new Map<object, () => void>();
  let scheduled = false;
  function notifySpace() {
    if (scheduled || !listeners.size || queue.size >= capacity) return;
    scheduled = true;
    // Cancellation can happen inside a CodeMirror update. Even a synchronous
    // Worker reply must not refresh a view until that update has finished.
    queueMicrotask(() => {
      scheduled = false;
      const ready = [...listeners];
      const active = ready.findIndex(([owner]) => owner === focus.active);
      if (active > 0) ready.unshift(...ready.splice(active, 1));
      for (const [owner, notify] of ready) {
        if (queue.size >= capacity) break;
        if (listeners.get(owner) !== notify) continue;
        listeners.delete(owner);
        notify();
      }
    });
  }
  let running: { owner: object; job: FenceJob } | undefined;
  let leases = 0;
  let pumping = false;

  function pump() {
    if (pumping) return;
    pumping = true;
    try {
      while (!running && queue.size) {
        const next =
          focus.active && queue.has(focus.active)
            ? focus.active
            : queue.keys().next().value!;
        const job = queue.get(next)!;
        // Checking the live document can itself cancel or replace this job.
        const check = job.live;
        const live = check?.();
        if (queue.get(next) !== job || job.live !== check) continue;
        queue.delete(next);
        if (!live) {
          job.settle("deferred");
          continue;
        }
        running = { owner: next, job };
        run(client, job, (result) => {
          if (running?.job !== job) return;
          running = undefined;
          try {
            job.settle(result);
          } finally {
            pump();
          }
        });
      }
    } finally {
      pumping = false;
      notifySpace();
    }
  }

  return function lease(owner: object): FenceClient {
    leases++;
    let disposed = false;
    return {
      onSpace(notify) {
        if (disposed) return;
        listeners.set(owner, notify);
        notifySpace();
      },
      start(job) {
        if (disposed) return;
        listeners.delete(owner);
        if (queue.size >= capacity) {
          const victim = focus.active === owner && queue.keys().next().value;
          if (!victim) {
            job.settle("deferred");
            return;
          }
          const previous = queue.get(victim)!;
          queue.delete(victim);
          queue.set(owner, job);
          previous.settle("deferred");
        } else queue.set(owner, job);
        pump();
      },
      cancel(dispose) {
        if (disposed) return;
        disposed = dispose;
        listeners.delete(owner);
        queue.delete(owner);
        if (running?.owner === owner) {
          running = undefined;
          client.cancel(true);
        }
        if (dispose && --leases === 0) client.cancel(true);
        pump();
      },
    };
  };
}
