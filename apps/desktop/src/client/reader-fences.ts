import type { parseReadingMarkdown } from "./canonical-parser";
import { createFenceModules, type FenceWorkerLoader } from "./fence-batches";
import { fenceLanguageId } from "./fence-language";
import { boundedFenceRows, fenceTokens } from "./fence-presentation";
import {
  FENCE_LIMIT,
  FENCE_STYLES,
  type FenceLanguage,
  type FenceRows,
} from "./fence-protocol";
import { isOwnedReadingCode } from "./reading-code-ownership";
import {
  isOwnedReadingCodeFoldBody,
  type ReadingHeadingFolds,
} from "./reading-heading-folds";
import type { ReadingSearchRegistry } from "./reading-search-registry";

type Tree = ReturnType<typeof parseReadingMarkdown>;
interface Candidate {
  id: number;
  block: HTMLElement;
  pre: HTMLElement;
  text: Text;
  value: string;
  language: FenceLanguage;
}

// Use canonical positions for both delimiters. A decoded language label alone
// cannot grant eligibility (e.g. j&#115;). Keep the original CR/LF offsets.
export function readerFenceText(
  node: Tree["children"][number],
  source: string
) {
  if (
    node?.type !== "code" ||
    !node.position ||
    !node.value.length ||
    node.value.length > FENCE_LIMIT.single
  )
    return;
  const language = fenceLanguageId(node.lang ?? "");
  if (!language) return;
  const { start, end } = node.position;
  const from = start.offset,
    to = end.offset;
  if (
    from === undefined ||
    to === undefined ||
    from < 0 ||
    to > source.length ||
    from >= to ||
    (from !== 0 &&
      !(from === 1 && source.startsWith("\uFEFF")) &&
      !/[\r\n]/.test(source[from - 1]))
  )
    return;
  const raw = source.slice(from, to);
  const open = /^(~{3,}|\x60{3,})[ \t]*([^ \t\r\n][^\r\n]*)(?:\r\n?|\n)/.exec(
    raw
  );
  if (
    !open ||
    fenceLanguageId(open[2]) !== language ||
    !raw.startsWith(node.value, open[0].length)
  )
    return;
  const close = /^(?:\r\n?|\n) {0,3}(~+|\x60+)[ \t]*$/.exec(
    raw.slice(open[0].length + node.value.length)
  );
  if (close?.[1].startsWith(open[1])) return { value: node.value, language };
}

const names = FENCE_STYLES.map(
  (style) =>
    Object.entries(fenceTokens).find(([, tokens]) =>
      tokens.some((token) => style.split(" ").includes("tok-" + token))
    )?.[0]
);

export function bindReaderFences(
  article: HTMLElement,
  source: string,
  tree: Tree,
  registry: Pick<ReadingSearchRegistry, "get">,
  folds: Pick<ReadingHeadingFolds, "subscribe">,
  current: () => boolean,
  load?: FenceWorkerLoader
) {
  const doc = article.ownerDocument,
    win = doc.defaultView;
  if (
    !win?.IntersectionObserver ||
    !win.CSS?.highlights ||
    !win.Highlight ||
    !current()
  )
    return;
  const highlights = win.CSS.highlights;
  const Mark = win.Highlight;
  const owned = new Map<string, Highlight>();
  const clear = () => {
    for (const [key, value] of owned)
      if (highlights.get(key) === value) highlights.delete(key);
    owned.clear();
  };
  const candidates = new Map<Element, Candidate>();
  const visible = new Set<Candidate>();
  const valid = ({ id, block, pre, text, value }: Candidate) => {
    const owner = pre.parentElement,
      code = pre.firstElementChild;
    const entry = registry.get(block);
    return (
      entry?.kind === "block" &&
      entry.id === id &&
      block.parentElement === article &&
      !block.hidden &&
      !pre.hidden &&
      owner?.parentElement === block &&
      isOwnedReadingCode(owner) &&
      isOwnedReadingCodeFoldBody(pre) &&
      code?.localName === "code" &&
      code.childNodes.length === 1 &&
      code.firstChild === text &&
      text.data === value
    );
  };
  for (const block of article.children) {
    const entry = registry.get(block as HTMLElement);
    if (entry?.kind !== "block") continue;
    const body = readerFenceText(tree.children[entry.id], source);
    if (!body) continue;
    const pre = block.firstElementChild?.querySelector("pre");
    const text = pre?.firstElementChild?.firstChild;
    if (!pre || !isOwnedReadingCodeFoldBody(pre) || text?.nodeType !== 3)
      continue;
    candidates.set(pre, {
      id: entry.id,
      block: block as HTMLElement,
      pre,
      text: text as Text,
      ...body,
    });
  }
  if (!candidates.size) return;
  let batch: Candidate[] = [];
  const client = createFenceModules(load)();
  let disposed = false;
  // These are the same ranges used by the current CSS highlights. Never
  // retain ranges on the full-document candidate list or across snapshots.
  const painted = new Map<Candidate, Map<string, Range[]>>();
  function rangesFor(item: Candidate, result: NonNullable<FenceRows[number]>) {
    const groups = new Map<string, Range[]>();
    const [row] = boundedFenceRows(
      [item.value.replace(/\r(?!\n)/g, "\n")],
      [result],
      "lines"
    ).rows;
    if (row) {
      for (let j = 0; j < row.length; j += 3) {
        const name = names[row[j + 2]];
        if (!name) continue;
        const range = doc.createRange();
        range.setStart(item.text, row[j]);
        range.setEnd(item.text, row[j + 1]);
        const group = groups.get(name) ?? [];
        group.push(range);
        groups.set(name, group);
      }
    }
    return groups;
  }
  function paint() {
    clear();
    try {
      const groups = new Map<string, Range[]>();
      for (const item of batch) {
        const colors = painted.get(item);
        if (!colors) continue;
        for (const [name, ranges] of colors) {
          const group = groups.get(name) ?? [];
          group.push(...ranges);
          groups.set(name, group);
        }
      }
      for (const [name, ranges] of groups) {
        const key = "agentic-code-" + name;
        const mark = new Mark(...ranges);
        mark.priority = -1; // Reader find (priority 0) always wins.
        owned.set(key, mark);
        highlights.set(key, mark);
      }
    } catch {
      painted.clear();
      clear();
    }
  }
  function refresh() {
    if (disposed) return;
    const next: Candidate[] = [];
    let remaining = FENCE_LIMIT.total;
    if (current())
      for (const item of [...visible].sort((a, b) => a.id - b.id)) {
        if (!valid(item) || item.value.length > remaining) continue;
        next.push(item);
        remaining -= item.value.length;
        if (next.length === FENCE_LIMIT.blocks || !remaining) break;
      }
    if (
      batch.length === next.length &&
      next.every((item, i) => batch[i] === item) &&
      !client.needsRetry(next.map((item) => !painted.has(item)))
    )
      return;
    batch = next;
    const previous = painted.size;
    for (const item of painted.keys())
      if (!next.includes(item)) painted.delete(item);
    if (previous !== painted.size) paint();
    if (!next.length) return client.cancel();
    const live = () => {
      if (disposed || batch !== next) return false;
      if (current() && next.every(valid)) return true;
      batch = [];
      painted.clear();
      clear();
      client.cancel();
      return false;
    };
    client.run(
      next.map((item) => item.value),
      next.map((item) => item.language),
      live,
      (rows) => {
        for (const [i, row] of rows.entries()) {
          const item = next[i];
          if (!row || painted.has(item)) continue;
          try {
            painted.set(item, rangesFor(item, row));
          } catch {
            // A failed range must not erase its healthy neighbours.
          }
        }
        paint();
      },
      {
        document: tree,
        positions: next.map((item) => item.id),
        completed: next.map((item) => painted.has(item)),
      }
    );
  }
  const observer = new win.IntersectionObserver((entries) => {
    if (disposed) return;
    for (const entry of entries) {
      const item = candidates.get(entry.target);
      if (!item) continue;
      if (entry.isIntersecting) visible.add(item);
      else visible.delete(item);
    }
    refresh();
  });
  for (const pre of candidates.keys()) observer.observe(pre);
  const unsubscribe = folds.subscribe(() => {
    refresh();
  });
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    observer.disconnect();
    unsubscribe();
    client.cancel();
    painted.clear();
    batch = [];
    clear();
    win.removeEventListener("pagehide", dispose);
  };
  win.addEventListener("pagehide", dispose, { once: true });
  return dispose;
}
