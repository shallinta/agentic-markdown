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
export type FenceWorkerLoader = (id: FenceModule) => Promise<Factory>;

// One import per module and window. A pending import retains at most one
// callback per interested view, even while the user scrolls or edits.
export function createFenceModules(load: FenceWorkerLoader = loadFenceWorker) {
  const modules = new Map<
    FenceModule,
    {
      factory?: Factory;
      waiting: Set<(factory: Factory) => void>;
    }
  >();
  function acquire(id: FenceModule, start: (factory: Factory) => void) {
    const entry = modules.get(id);
    if (entry?.factory) {
      start(entry.factory);
      return;
    }
    const waiting = entry?.waiting ?? new Set<typeof start>();
    waiting.add(start);
    if (!entry) {
      modules.set(id, { waiting });
      try {
        void load(id).then(
          (factory) => {
            modules.set(id, { factory, waiting });
            for (const notify of waiting) notify(factory);
            waiting.clear();
          },
          () => modules.delete(id)
        );
      } catch {
        modules.delete(id);
      }
    }
    return () => waiting.delete(start);
  }

  return function createView() {
    const clients = new Map<
      FenceModule,
      ReturnType<typeof createFenceWorkerClient>
    >();
    const pending = new Set<() => void>();
    function cancel(keep: readonly FenceLanguage[] = []) {
      for (const release of pending) release();
      pending.clear();
      for (const [id, client] of clients) {
        const retain = keep.some((language) => fenceModule(language) === id);
        client.cancel(!retain);
        if (!retain) clients.delete(id);
      }
    }
    return {
      cancel,
      run(
        texts: string[],
        languages: FenceLanguage[],
        live: () => boolean,
        publish: (rows: FenceRows, waiting: ReadonlySet<FenceModule>) => void
      ) {
        if (
          !validTexts(texts) ||
          !validFenceLanguages(languages, texts.length) ||
          !live()
        )
          return cancel();
        cancel(languages);
        const rows: FenceRows = texts.map(() => null);
        const waiting = new Set(languages.map(fenceModule));
        // Enforce the shared budget before splitting. Neither import nor
        // parsing of one grammar blocks the first paint of another.
        for (const id of waiting) {
          const indices = texts
            .map((_, i) => i)
            .filter((i) => fenceModule(languages[i]) === id);
          const release = acquire(id, (factory) => {
            if (!live()) return;
            const client = clients.get(id) ?? createFenceWorkerClient(factory);
            clients.set(id, client);
            client.run(
              indices.map((i) => texts[i]),
              (_, result) => {
                if (!live()) return;
                indices.forEach((index, i) => {
                  rows[index] = result[i];
                });
                waiting.delete(id);
                publish(rows.slice(), new Set(waiting));
              },
              indices.map((i) => languages[i])
            );
          });
          if (release) pending.add(release);
        }
      },
    };
  };
}
