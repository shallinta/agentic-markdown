import type { FenceLanguage, FenceModule } from "./fence-protocol";

// Shared by both windows, without pulling CodeMirror into the reader.
export const javascriptFence = {
  name: "JavaScript",
  alias: ["js"],
  async worker(this: void) {
    const { default: LocalWorker } =
      await import("./fence-parser.worker?worker&inline");
    return () => new LocalWorker();
  },
};
// Keep paths literal for Vite and require a loader for every wire module.
const workers = {
  javascript: javascriptFence.worker,
  cpp: async () => {
    const { default: LocalWorker } =
      await import("./cpp-fence.worker?worker&inline");
    return () => new LocalWorker();
  },
  rust: async () => {
    const { default: LocalWorker } =
      await import("./rust-fence.worker?worker&inline");
    return () => new LocalWorker();
  },
  java: async () => {
    const { default: LocalWorker } =
      await import("./java-fence.worker?worker&inline");
    return () => new LocalWorker();
  },
  go: async () => {
    const { default: LocalWorker } =
      await import("./go-fence.worker?worker&inline");
    return () => new LocalWorker();
  },
  shell: async () => {
    const { default: LocalWorker } =
      await import("./shell-fence.worker?worker&inline");
    return () => new LocalWorker();
  },
  json: async () => {
    const { default: LocalWorker } =
      await import("./json-fence.worker?worker&inline");
    return () => new LocalWorker();
  },
  python: async () => {
    const { default: LocalWorker } =
      await import("./python-fence.worker?worker&inline");
    return () => new LocalWorker();
  },
  xml: async () => {
    const { default: LocalWorker } =
      await import("./xml-fence.worker?worker&inline");
    return () => new LocalWorker();
  },
  yaml: async () => {
    const { default: LocalWorker } =
      await import("./yaml-fence.worker?worker&inline");
    return () => new LocalWorker();
  },
  html: async () => {
    const { default: LocalWorker } =
      await import("./html-fence.worker?worker&inline");
    return () => new LocalWorker();
  },
  css: async () => {
    const { default: LocalWorker } =
      await import("./css-fence.worker?worker&inline");
    return () => new LocalWorker();
  },
} satisfies Record<FenceModule, typeof javascriptFence.worker>;
export function loadFenceWorker(id: FenceModule) {
  return workers[id]();
}
const languages = {
  javascript: javascriptFence,
  typescript: { name: "TypeScript", alias: ["ts"] },
  jsx: { name: "JSX", alias: [] },
  tsx: { name: "TSX", alias: [] },
  json: { name: "JSON", alias: [] },
  python: { name: "Python", alias: ["py"] },
  css: { name: "CSS", alias: [] },
  html: { name: "HTML", alias: ["htm"] },
  xml: { name: "XML", alias: [] },
  yaml: { name: "YAML", alias: ["yml"] },
  shell: { name: "Shell", alias: ["sh", "bash"] },
  go: { name: "Go", alias: ["golang"] },
  java: { name: "Java", alias: [] },
  rust: { name: "Rust", alias: ["rs"] },
  cpp: { name: "C++", alias: ["cpp"] },
  c: { name: "C", alias: [] },
} satisfies Record<FenceLanguage, { name: string; alias: string[] }>;
const aliases = new Map<string, FenceLanguage>();
for (const id of Object.keys(languages) as FenceLanguage[]) {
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
