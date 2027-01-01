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
type Listener = (factory?: Factory) => void;
export type FenceWorkerLoader = (id: FenceModule) => Promise<Factory>;

// One import per module and window. A pending import retains at most one
// callback per interested view, even while the user scrolls or edits.
export function createFenceModules(load: FenceWorkerLoader = loadFenceWorker) {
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
        for (const notify of waiting) notify(factory);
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
    let retry = false;
    function cancel(keep: readonly FenceLanguage[] = []) {
      retry = false;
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
      needsRetry(incompletePaint = false) {
        // A failed neighbour must not restart work that is still arriving.
        if (pending.size) return false;
        let failed = retry || incompletePaint;
        for (const client of clients.values()) {
          const { state } = client.read();
          if (state === "解析中") return false;
          if (state === "失败") failed = true;
        }
        return failed;
      },
      run(
        texts: string[],
        languages: FenceLanguage[],
        live: () => boolean,
        publish: (rows: FenceRows, waiting: ReadonlySet<FenceModule>) => void,
        completed?: readonly boolean[]
      ) {
        if (
          !validTexts(texts) ||
          !validFenceLanguages(languages, texts.length) ||
          !live()
        )
          return cancel();
        cancel(languages);
        const rows: FenceRows = texts.map(() => null);
        const groups = new Map<FenceModule, number[]>();
        languages.forEach((language, i) => {
          if (completed?.[i]) return;
          const id = fenceModule(language);
          const indices = groups.get(id) ?? [];
          indices.push(i);
          groups.set(id, indices);
        });
        const waiting = new Set(groups.keys());
        // Enforce the shared budget before splitting. Neither import nor
        // parsing of one grammar blocks the first paint of another.
        for (const [id, indices] of groups) {
          const release = acquire(id, (factory) => {
            pending.delete(id);
            if (!live()) return;
            if (!factory) {
              retry = true;
              return;
            }
            const client = clients.get(id) ?? createFenceWorkerClient(factory);
            clients.set(id, client);
            client.run(
              indices.map((i) => texts[i]),
              (_, result) => {
                if (!live()) return;
                if (result.includes(null)) retry = true;
                indices.forEach((index, i) => {
                  rows[index] = result[i];
                });
                waiting.delete(id);
                publish(rows.slice(), new Set(waiting));
              },
              indices.map((i) => languages[i])
            );
          });
          if (release) pending.set(id, release);
        }
      },
    };
  };
}
