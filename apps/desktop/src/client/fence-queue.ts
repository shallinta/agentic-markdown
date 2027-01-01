import {
  FENCE_LIMIT,
  type FenceLanguage,
  type FenceRows,
} from "./fence-protocol";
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

interface Focus {
  active?: object;
}

interface Lane {
  used(): number;
  next(): object | undefined;
  fits(owner: object, available: number): boolean;
  dispatch(owner: object): void;
}

// Only the two module queues retain jobs. Derive the budget from their
// running requests so cancellation and failure cannot leak a reservation.
export function fenceWindow(focus: Focus) {
  const lanes = new Set<Lane>();
  let pumping = false;
  function choose() {
    let available = FENCE_LIMIT.total;
    for (const lane of lanes) available -= lane.used();
    let choice: { lane: Lane; owner: object } | undefined;
    for (const lane of lanes) {
      const owner = lane.next();
      if (!owner || !lane.fits(owner, available)) continue;
      if (owner === focus.active) return { lane, owner };
      choice ??= { lane, owner };
    }
    return choice;
  }
  function pump() {
    if (pumping) return;
    pumping = true;
    try {
      for (;;) {
        const choice = choose();
        if (!choice) break;
        const { lane, owner } = choice;
        // Rotate ties. A live check, cancellation or synchronous reply can
        // change both queues, so select afresh after each dispatch.
        lane.dispatch(owner);
        lanes.delete(lane);
        lanes.add(lane);
      }
    } finally {
      pumping = false;
    }
  }
  return { lanes, pump, choose };
}

// One lane per module, one lease per interested view. The timeout belongs
// to the running Worker only. Waiting or yielding never spends a retry.
export function sharedFenceQueue(
  factory: () => FenceWorker,
  capacity: number,
  focus: Focus,
  windowQueue?: ReturnType<typeof fenceWindow>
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
  let running: { owner: object; job: FenceJob; units: number } | undefined;
  let leases = 0;
  let pumping = false;

  function nextOwner() {
    if (running) return;
    return focus.active && queue.has(focus.active)
      ? focus.active
      : queue.keys().next().value;
  }
  function cost(job: FenceJob) {
    return job.texts.reduce((n, text) => n + text.length, 0);
  }
  function dispatch(next: object) {
    const job = queue.get(next)!;
    const check = job.live;
    const live = check?.();
    // A live check may have submitted work to the other module without
    // changing focus. Revalidate the winner before starting the timer.
    if (queue.get(next) !== job || job.live !== check) return;
    if (windowQueue && windowQueue.choose()?.owner !== next) return;
    queue.delete(next);
    if (!live) {
      job.settle("deferred");
      return;
    }
    running = { owner: next, job, units: cost(job) };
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
  windowQueue?.lanes.add({
    used: () => running?.units ?? 0,
    next: nextOwner,
    fits: (owner, available) => cost(queue.get(owner)!) <= available,
    dispatch(owner) {
      try {
        dispatch(owner);
      } finally {
        notifySpace();
      }
    },
  });

  function pump() {
    if (windowQueue) {
      windowQueue.pump();
      notifySpace();
      return;
    }
    if (pumping) return;
    pumping = true;
    try {
      while (!running && queue.size) dispatch(nextOwner()!);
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
