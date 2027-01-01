import { loadFenceWorker } from "./fence-language";
import {
  fenceModule,
  validFenceLanguages,
  validTexts,
  type FenceLanguage,
  type FenceModule,
  type FenceRows,
} from "./fence-protocol";
import {
  directFenceClient,
  fenceWindow,
  sharedFenceQueue,
  type FenceClient,
  type FenceOutcome,
} from "./fence-queue";
import type { FenceWorker } from "./fence-worker-client";

type Factory = () => FenceWorker;
type Listener = (factory?: Factory, attempt?: object) => void;
export type FenceWorkerLoader = (id: FenceModule) => Promise<Factory>;

interface Flight {
  resumed: boolean;
  // A failed module is retried serially. Include its remaining queue in
  // the match so changing a neighbour cannot silently drop a queued row.
  split: boolean;
  document: object;
  positions: number[];
  languages: FenceLanguage[];
  texts: string[];
  receive?: (result: FenceOutcome) => void;
  // The editor waits briefly before dispatch. Keep at most one response
  // per matching module during that interval, never its old view callback.
  ready?: FenceOutcome;
  live?: () => boolean;
}

function startFlight(client: FenceClient, flight: Flight) {
  function settle(result: FenceOutcome) {
    if (flight.receive) flight.receive(result);
    else flight.ready = result;
  }
  client.start({
    texts: flight.split ? flight.texts.slice(0, 1) : flight.texts,
    languages: flight.split ? flight.languages.slice(0, 1) : flight.languages,
    get live() {
      return flight.live;
    },
    settle,
  });
}

// The initial attempt and at most two retries on fresh demand. Only failures
// consume space, keyed by immutable document and source position, never text.
const attempts = 3;
interface Failures {
  imports: Map<FenceModule, { count: number; attempt: object }>;
  workers: Map<number, number>;
  blocks: Map<number, number>;
}

// One import per module and window. A pending import retains at most one
// callback per interested view, even while the user scrolls or edits.
export function createFenceModules(
  load: FenceWorkerLoader = loadFenceWorker,
  options?: { waitingPerModule: number; shareWindowBudget?: boolean }
) {
  const capacity = options?.waitingPerModule;
  if (
    options &&
    (!Number.isSafeInteger(capacity) || options.waitingPerModule < 1)
  )
    throw new RangeError("Invalid fence queue capacity");
  const focus: { active?: object } = {};
  const windowQueue = options?.shareWindowBudget
    ? fenceWindow(focus)
    : undefined;
  function focusView(active?: object) {
    if (focus.active === active) return;
    focus.active = active;
    // A newly focused job may fit the remaining budget. Never publish
    // a synchronous reply from inside the editor's focus update.
    if (windowQueue) queueMicrotask(windowQueue.pump);
  }
  const shared = new Map<FenceModule, ReturnType<typeof sharedFenceQueue>>();
  function open(id: FenceModule, factory: Factory, owner: object) {
    if (capacity === undefined) return directFenceClient(factory);
    let lease = shared.get(id);
    if (!lease) {
      lease = sharedFenceQueue(factory, capacity, focus, windowQueue);
      shared.set(id, lease);
    }
    return lease(owner);
  }
  const failures = new WeakMap<object, Failures>();
  const modules = new Map<
    FenceModule,
    {
      factory?: Factory;
      waiting: Set<Listener>;
    }
  >();
  function eligible(
    failed: Failures | undefined,
    id: FenceModule,
    position: number
  ) {
    return (
      !failed ||
      ((!!modules.get(id)?.factory ||
        (failed.imports.get(id)?.count ?? 0) < attempts) &&
        (failed.workers.get(position) ?? 0) < attempts &&
        (failed.blocks.get(position) ?? 0) < attempts)
    );
  }
  function acquire(id: FenceModule, start: Listener) {
    const entry = modules.get(id);
    if (entry?.factory) {
      start(entry.factory);
      return;
    }
    const waiting = entry?.waiting ?? new Set<typeof start>();
    waiting.add(start);
    if (!entry) {
      modules.set(id, { waiting });
      const settle = (factory?: Factory) => {
        if (factory) modules.set(id, { factory, waiting });
        else modules.delete(id);
        const attempt = {};
        for (const notify of waiting) notify(factory, attempt);
        waiting.clear();
      };
      try {
        void load(id).then(settle, () => settle());
      } catch {
        settle();
        return;
      }
    }
    return () => waiting.delete(start);
  }

  return function createView(canResume?: () => boolean) {
    const token = {};
    const clients = new Map<FenceModule, FenceClient>();
    const pending = new Map<FenceModule, () => void>();
    const flights = new Map<FenceModule, Flight>();
    // Only the current viewport can resume. Retain the interrupted group
    // and its split tail, never resubmit successful or failed neighbours.
    const deferred = new Map<FenceModule, () => void>();
    function watchSpace(id: FenceModule) {
      if (!canResume) return;
      clients.get(id)?.onSpace?.(() => {
        const resume = deferred.get(id);
        if (!resume || !canResume() || deferred.get(id) !== resume) return;
        deferred.delete(id);
        waiting.add(id);
        resume();
      });
    }
    let generation = 0;
    let retry = false;
    let waiting = new Set<FenceModule>();
    function reset(
      keep: readonly FenceLanguage[],
      matches?: (id: FenceModule, flight: Flight) => boolean
    ) {
      const turn = ++generation;
      retry = false;
      deferred.clear();
      waiting.clear();
      for (const release of pending.values()) release();
      pending.clear();
      for (const [id, client] of clients) {
        const retain = keep.some((language) => fenceModule(language) === id);
        const flight = flights.get(id);
        if (flight) {
          flight.receive = undefined;
          flight.live = undefined;
          if (retain && matches?.(id, flight)) continue;
          flights.delete(id);
        }
        if (!retain) clients.delete(id);
        client.cancel(!retain);
        // Releasing a slot may synchronously run a different view which
        // submits a newer batch for this view. Never reset its clients.
        if (turn !== generation) return;
      }
      return turn;
    }
    function cancel(keep: readonly FenceLanguage[] = []) {
      reset(keep);
    }
    return {
      shared: capacity !== undefined,
      activate() {
        if (capacity !== undefined) focusView(token);
      },
      deactivate() {
        if (focus.active === token) focusView();
      },
      hasDeferred() {
        return deferred.size > 0;
      },
      resumeAfterComposition() {
        for (const id of deferred.keys()) watchSpace(id);
      },
      retryDeferred() {
        if (focus.active !== token || !deferred.size) return;
        const turn = generation;
        // Register the whole turn before the first possible synchronous
        // reply. A nested retry must not claim the remaining groups twice.
        const batch = [...deferred];
        deferred.clear();
        for (const [id] of batch) waiting.add(id);
        for (const [id, resume] of batch) {
          if (turn !== generation) return;
          if (focus.active === token) resume();
          else {
            waiting.delete(id);
            deferred.set(id, resume);
          }
        }
      },
      cancel,
      // Pure scroll only. An immutable document plus the exact same ranges
      // guarantees equal text. Recheck the actual slices before delivery.
      pause(
        document: object,
        bodies: readonly {
          from: number;
          to: number;
          language: FenceLanguage;
          painted?: boolean;
          mapping?: { units: number };
        }[]
      ) {
        const failed = failures.get(document);
        reset(
          bodies.map((b) => b.language),
          (id, flight) => {
            if (flight.document !== document) return false;
            const group = bodies.filter(
              (b) =>
                !b.painted &&
                fenceModule(b.language) === id &&
                eligible(failed, id, b.from)
            );
            return (
              group.length === flight.positions.length &&
              group.every(
                (b, i) =>
                  b.from === flight.positions[i] &&
                  b.language === flight.languages[i] &&
                  (b.mapping?.units ?? b.to - b.from) === flight.texts[i].length
              )
            );
          }
        );
      },
      needsRetry() {
        // A failed neighbour must not restart work that is still arriving.
        if (waiting.size || (canResume && deferred.size)) return false;
        return retry || deferred.size > 0;
      },
      run(
        texts: string[],
        languages: FenceLanguage[],
        live: () => boolean,
        publish: (rows: FenceRows, waiting: ReadonlySet<FenceModule>) => void,
        task: {
          document: object;
          positions: number[];
          completed?: readonly boolean[];
        }
      ) {
        if (!validTexts(texts) || !validFenceLanguages(languages, texts.length))
          return cancel();
        const before = generation;
        const available = live();
        if (generation !== before) return;
        if (!available) return cancel();
        const { document, positions, completed } = task;
        let failed = failures.get(document);
        if (!failed) {
          failed = {
            imports: new Map(),
            workers: new Map(),
            blocks: new Map(),
          };
          failures.set(document, failed);
        }
        const { imports, workers, blocks } = failed;
        function recordFailure(counter: Map<number, number>, index: number) {
          const key = positions[index];
          const count = (counter.get(key) ?? 0) + 1;
          counter.set(key, count);
          if (count < attempts) retry = true;
        }
        const rows: FenceRows = texts.map(() => null);
        const groups = new Map<FenceModule, number[]>();
        languages.forEach((language, i) => {
          if (completed?.[i]) return;
          const id = fenceModule(language);
          if (!eligible(failed, id, positions[i])) return;
          const indices = groups.get(id) ?? [];
          indices.push(i);
          groups.set(id, indices);
        });
        const current = reset(languages, (id, flight) => {
          const indices = groups.get(id);
          return (
            flight.document === document &&
            !!indices &&
            indices.length === flight.positions.length &&
            indices.every(
              (index, i) =>
                positions[index] === flight.positions[i] &&
                languages[index] === flight.languages[i] &&
                texts[index] === flight.texts[i]
            )
          );
        });
        if (current === undefined) return;
        const valid = () =>
          current === generation && live() && current === generation;
        waiting = new Set(groups.keys());
        // Enforce the shared budget before splitting. Neither import nor
        // parsing of one grammar blocks the first paint of another.
        for (const [id, indices] of groups) {
          if (!valid()) return;
          const release = acquire(id, (factory, attempt = {}) => {
            pending.delete(id);
            if (!valid()) return;
            if (!factory) {
              waiting.delete(id);
              // One rejected import may notify multiple views of this document.
              const last = imports.get(id);
              const count =
                last?.attempt === attempt ? last.count : (last?.count ?? 0) + 1;
              imports.set(id, { count, attempt });
              if (count < attempts) retry = true;
              return;
            }
            imports.delete(id);
            const client = clients.get(id) ?? open(id, factory, token);
            clients.set(id, client);
            // A bad reply cannot identify its offending block. On fresh
            // demand, probe those bodies separately on the same client.
            const split =
              flights.get(id)?.split ??
              indices.some((i) => workers.has(positions[i]));
            const queue = split ? indices.map((i) => [i]) : [indices];
            function submit(resumed = false) {
              if (!queue.length || !valid()) return;
              const group = queue.shift()!;
              const previous = flights.get(id);
              const remaining = split ? group.concat(...queue) : group;
              const flight: Flight = previous ?? {
                resumed,
                document,
                split,
                positions: remaining.map((i) => positions[i]),
                languages: remaining.map((i) => languages[i]),
                texts: remaining.map((i) => texts[i]),
              };
              function receive(result: FenceOutcome) {
                if (flights.get(id) !== flight || flight.receive !== receive)
                  return;
                flights.delete(id);
                flight.receive = undefined;
                flight.live = undefined;
                if (!valid()) return;
                if (result === "deferred") {
                  waiting.delete(id);
                  queue.unshift(group);
                  deferred.set(id, () => submit(true));
                  watchSpace(id);
                  return;
                }
                if (!queue.length) waiting.delete(id);
                if (result) {
                  group.forEach((index, i) => {
                    const key = positions[index];
                    if (result[i] === null) recordFailure(blocks, index);
                    else {
                      workers.delete(key);
                      blocks.delete(key);
                    }
                    rows[index] = result[i];
                  });
                  // Another grammar may resume in the next space notification.
                  // A synchronous reply must not announce a completed batch.
                  const remainingModules = new Set(waiting);
                  if (canResume)
                    for (const pendingId of deferred.keys())
                      remainingModules.add(pendingId);
                  publish(rows.slice(), remainingModules);
                } else if (group.length === 1) recordFailure(workers, group[0]);
                else {
                  for (const i of group) workers.set(positions[i], 0);
                  retry = true;
                }
                submit(flight.resumed);
              }
              // Composition can start after admission but before dispatch.
              flight.live =
                flight.resumed && canResume
                  ? () => valid() && canResume()
                  : valid;
              flight.receive = receive;
              // A paused job may have yielded its place before the new
              // viewport was scanned. This run is already fresh demand.
              if (!previous || previous.ready === "deferred") {
                flight.ready = undefined;
                flights.set(id, flight);
                startFlight(client, flight);
              } else if (flight.ready !== undefined) receive(flight.ready);
            }
            submit();
          });
          if (release) pending.set(id, release);
        }
      },
    };
  };
}
