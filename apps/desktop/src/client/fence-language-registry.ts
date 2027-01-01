import {
  LanguageDescription,
  LanguageSupport,
  LRLanguage,
} from "@codemirror/language";

import type { Grammar } from "./fence-measurement";
import type { FenceWorker } from "./fence-worker-client";

export type FenceEngine = Grammar | (() => FenceWorker);
export type FenceLoader = () => Promise<FenceEngine>;

// The imports are literal build targets. Neither a document nor a display
// label can select a module path. Versions are pinned in the desktop package.
const languages = {
  javascript: {
    name: "JavaScript",
    alias: ["js"],
    async load() {
      const { parser } = await import("@lezer/javascript");
      return new LanguageSupport(LRLanguage.define({ parser }));
    },
    async worker() {
      const { default: LocalWorker } =
        await import("./fence-parser.worker?worker&inline");
      return () => new LocalWorker();
    },
  },
};
type LanguageId = keyof typeof languages;
const aliases = new Map<string, LanguageId>();
for (const id of Object.keys(languages) as LanguageId[]) {
  const entry = languages[id];
  for (const name of [entry.name, ...entry.alias])
    aliases.set(name.toLowerCase(), id);
}

// Include the separator or one extra character to reject longer names.
export const FENCE_INFO_PREFIX =
  Math.max(...Array.from(aliases.keys(), (name) => name.length)) + 1;
export function fenceLanguageId(info: string) {
  const prefix = info.slice(0, FENCE_INFO_PREFIX);
  const separator = prefix.search(/[ \t]/);
  const word = separator < 0 ? prefix : prefix.slice(0, separator);
  return aliases.get(word.toLowerCase());
}

// One instance per window and execution path. Cache only the parser or
// worker factory. Live workers and pending requests still belong to views.
export function createFenceLanguageRegistry(
  mode: "direct" | "worker" | FenceLoader,
  onReady: (id: LanguageId) => void
) {
  const entries = new Map<
    LanguageId,
    {
      load: FenceLoader;
      engine?: FenceEngine;
      pending?: Promise<void>;
      status: "加载中" | "可用" | "失败";
      loads: number;
      hits: number;
    }
  >();

  function loader(id: LanguageId): FenceLoader {
    if (typeof mode === "function") return mode;
    if (mode === "worker") return () => languages[id].worker();
    const description = LanguageDescription.of(languages[id]);
    return async () => (await description.load()).language.parser;
  }

  return {
    acquire(id: LanguageId) {
      let entry = entries.get(id);
      if (entry && entry.status !== "失败") {
        entry.hits++;
        return entry.pending ?? Promise.resolve();
      }
      if (!entry) {
        entry = { load: loader(id), status: "加载中", loads: 0, hits: 0 };
        entries.set(id, entry);
      }
      entry.status = "加载中";
      entry.loads++;
      const target = entry;
      let loading: Promise<FenceEngine>;
      try {
        loading = target.load();
      } catch {
        target.status = "失败";
        return Promise.resolve();
      }
      target.pending = loading.then(
        (engine) => {
          target.pending = undefined;
          target.engine = engine;
          target.status = "可用";
          onReady(id);
        },
        () => {
          target.pending = undefined;
          target.status = "失败";
        }
      );
      return target.pending;
    },
    engine: (id: LanguageId) => entries.get(id)?.engine,
    read(id: LanguageId) {
      const entry = entries.get(id);
      return {
        loads: entry?.loads ?? 0,
        hits: entry?.hits ?? 0,
        status: entry?.status ?? "空闲",
      };
    },
  };
}
