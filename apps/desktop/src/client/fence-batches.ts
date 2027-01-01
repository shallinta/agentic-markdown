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
    let generation = 0;
    let retry = false;
    let waiting = new Set<FenceModule>();
    const blocked = new Set<number>();
    function cancel(keep: readonly FenceLanguage[] = []) {
      generation++;
      retry = false;
      waiting.clear();
      blocked.clear();
      for (const release of pending.values()) release();
      pending.clear();
      for (const [id, client] of clients) {
        const retain = keep.some((language) => fenceModule(language) === id);
        client.cancel(!retain);
        if (!retain) clients.delete(id);
      }
    }
    return {
      cancel,
      needsRetry(missing?: readonly boolean[]) {
        // A failed neighbour must not restart work that is still arriving.
        if (waiting.size) return false;
        return retry || !!missing?.some((value, i) => value && !blocked.has(i));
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
        cancel(languages);
        const { document, positions, completed } = task;
        const current = generation;
        const valid = () => current === generation && live();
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
          if (count >= attempts) blocked.add(index);
          else retry = true;
        }
        const rows: FenceRows = texts.map(() => null);
        const groups = new Map<FenceModule, number[]>();
        languages.forEach((language, i) => {
          if (completed?.[i]) return;
          const id = fenceModule(language);
          if (
            (!modules.get(id)?.factory &&
              (imports.get(id)?.count ?? 0) >= attempts) ||
            (workers.get(positions[i]) ?? 0) >= attempts ||
            (blocks.get(positions[i]) ?? 0) >= attempts
          ) {
            blocked.add(i);
            return;
          }
          const indices = groups.get(id) ?? [];
          indices.push(i);
          groups.set(id, indices);
        });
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
              if (count >= attempts) indices.forEach((i) => blocked.add(i));
              else retry = true;
              return;
            }
            imports.delete(id);
            const client = clients.get(id) ?? createFenceWorkerClient(factory);
            clients.set(id, client);
            // A bad reply cannot identify its offending block. On fresh
            // demand, probe those bodies separately on the same client.
            const split = indices.some((i) => workers.has(positions[i]));
            const queue = split ? indices.map((i) => [i]) : [indices];
            function submit() {
              const group = queue.shift();
              if (!group || !valid()) return;
              client.run(
                group.map((i) => texts[i]),
                (_, result) => {
                  if (!valid()) return;
                  group.forEach((index, i) => {
                    const key = positions[index];
                    if (result[i] === null) recordFailure(blocks, index);
                    else {
                      workers.delete(key);
                      blocks.delete(key);
                    }
                    rows[index] = result[i];
                  });
                  if (!queue.length) waiting.delete(id);
                  publish(rows.slice(), new Set(waiting));
                  submit();
                },
                group.map((i) => languages[i]),
                () => {
                  if (!valid()) return;
                  if (group.length === 1) recordFailure(workers, group[0]);
                  else {
                    for (const i of group) workers.set(positions[i], 0);
                    retry = true;
                  }
                  if (!queue.length) waiting.delete(id);
                  submit();
                }
              );
            }
            submit();
          });
          if (release) pending.set(id, release);
        }
      },
    };
  };
}
