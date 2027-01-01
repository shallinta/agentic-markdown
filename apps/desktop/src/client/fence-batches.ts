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
  createFenceWorkerClient,
  type FenceWorker,
} from "./fence-worker-client";

type Factory = () => FenceWorker;
type Listener = (factory?: Factory, attempt?: object) => void;
export type FenceWorkerLoader = (id: FenceModule) => Promise<Factory>;

interface Flight {
  // A failed module is retried serially. Include its remaining queue in
  // the match so changing a neighbour cannot silently drop a queued row.
  split: boolean;
  document: object;
  positions: number[];
  languages: FenceLanguage[];
  texts: string[];
  receive?: (result: FenceRows | null) => void;
  // The editor waits briefly before dispatch. Keep at most one response
  // per matching module during that interval, never its old view callback.
  ready?: FenceRows | null;
}

function startFlight(
  client: ReturnType<typeof createFenceWorkerClient>,
  flight: Flight
) {
  function settle(result: FenceRows | null) {
    if (flight.receive) flight.receive(result);
    else flight.ready = result;
  }
  client.run(
    flight.split ? flight.texts.slice(0, 1) : flight.texts,
    (_, result) => settle(result),
    flight.split ? flight.languages.slice(0, 1) : flight.languages,
    () => settle(null)
  );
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
export function createFenceModules(load: FenceWorkerLoader = loadFenceWorker) {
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

  return function createView() {
    const clients = new Map<
      FenceModule,
      ReturnType<typeof createFenceWorkerClient>
    >();
    const pending = new Map<FenceModule, () => void>();
    const flights = new Map<FenceModule, Flight>();
    let generation = 0;
    let retry = false;
    let waiting = new Set<FenceModule>();
    function reset(
      keep: readonly FenceLanguage[],
      matches?: (id: FenceModule, flight: Flight) => boolean
    ) {
      generation++;
      retry = false;
      waiting.clear();
      for (const release of pending.values()) release();
      pending.clear();
      for (const [id, client] of clients) {
        const retain = keep.some((language) => fenceModule(language) === id);
        const flight = flights.get(id);
        if (flight) {
          flight.receive = undefined;
          if (retain && matches?.(id, flight)) continue;
          flights.delete(id);
        }
        client.cancel(!retain);
        if (!retain) clients.delete(id);
      }
    }
    function cancel(keep: readonly FenceLanguage[] = []) {
      reset(keep);
    }
    return {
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
                  b.to - b.from === flight.texts[i].length
              )
            );
          }
        );
      },
      needsRetry() {
        // A failed neighbour must not restart work that is still arriving.
        if (waiting.size) return false;
        return retry;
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
        if (
          !validTexts(texts) ||
          !validFenceLanguages(languages, texts.length) ||
          !live()
        )
          return cancel();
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
        reset(languages, (id, flight) => {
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
        const current = generation;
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
            const client = clients.get(id) ?? createFenceWorkerClient(factory);
            clients.set(id, client);
            // A bad reply cannot identify its offending block. On fresh
            // demand, probe those bodies separately on the same client.
            const split =
              flights.get(id)?.split ??
              indices.some((i) => workers.has(positions[i]));
            const queue = split ? indices.map((i) => [i]) : [indices];
            function submit() {
              if (!queue.length || !valid()) return;
              const group = queue.shift()!;
              const previous = flights.get(id);
              const remaining = split ? group.concat(...queue) : group;
              const flight: Flight = previous ?? {
                document,
                split,
                positions: remaining.map((i) => positions[i]),
                languages: remaining.map((i) => languages[i]),
                texts: remaining.map((i) => texts[i]),
              };
              function receive(result: FenceRows | null) {
                if (flights.get(id) !== flight || flight.receive !== receive)
                  return;
                flights.delete(id);
                flight.receive = undefined;
                if (!valid()) return;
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
                  publish(rows.slice(), new Set(waiting));
                } else if (group.length === 1) recordFailure(workers, group[0]);
                else {
                  for (const i of group) workers.set(positions[i], 0);
                  retry = true;
                }
                submit();
              }
              flight.receive = receive;
              if (!previous) {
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
