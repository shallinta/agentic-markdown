import type { parseReadingMarkdown } from "./canonical-parser";
import { createFenceModules, type FenceWorkerLoader } from "./fence-batches";
import { fenceLanguageId } from "./fence-language";
import { maxPrefix } from "./fence-prefix";
import { boundedFenceRows, fenceTokens } from "./fence-presentation";
import {
  FENCE_LIMIT,
  FENCE_STYLES,
  type FenceLanguage,
  type FenceRows,
} from "./fence-protocol";
import { fenceSelection } from "./fence-selection";
import {
  isOwnedReadingCode,
  originalFenceText,
  nestedReadingBody,
} from "./reading-code-ownership";
import {
  checkedIndentedFence,
  nestedReadingFence,
  quoteInList,
  readingListPrefix,
  rootListPrefix,
  type ReadingListPrefix,
} from "./reading-fence-lines";
import {
  isOwnedReadingCodeFoldBody,
  type ReadingHeadingFolds,
} from "./reading-heading-folds";
import type { ReadingSearchRegistry } from "./reading-search-registry";

type Tree = ReturnType<typeof parseReadingMarkdown>;
interface Candidate {
  id: number;
  from: number;
  nested?: { node: object; ancestors: readonly string[] };
  block: HTMLElement;
  pre: HTMLElement;
  text: Text;
  value: string;
  language: FenceLanguage;
  rangeFailures?: number;
  colorFailures?: Map<string, number>;
  unavailable?: boolean;
}

interface Painting {
  slot: number;
  painting?: boolean;
  retryRow?: NonNullable<FenceRows[number]>;
  pending: Map<string, Range[]>;
  owned: Map<string, Highlight>;
}

const maxAttempts = 3;

// Use canonical positions for both delimiters. A decoded language label alone
// cannot grant eligibility (e.g. j&#115;). Keep the original CR/LF offsets.
export function readerFenceText(
  node: Tree["children"][number],
  source: string,
  container: number | ReadingListPrefix = 0
) {
  if (
    node?.type !== "code" ||
    !node.position ||
    node.value.length > FENCE_LIMIT.single
  )
    return;
  const language = fenceLanguageId(node.lang ?? "");
  if (!language) return;
  if (container !== 0) {
    const nested = nestedReadingFence(node, source, container);
    if (nested?.value && fenceLanguageId(nested.info) === language)
      return { value: nested.value, language };
    return;
  }
  if (!node.value.length) return;
  const { start, end } = node.position;
  const from = start.offset,
    to = end.offset;
  if (
    from === undefined ||
    to === undefined ||
    from < 0 ||
    to > source.length ||
    from >= to
  )
    return;
  let lineStart = from;
  while (from - lineStart < 3 && source[lineStart - 1] === " ") lineStart--;
  if (
    lineStart !== 0 &&
    !(lineStart === 1 && source.startsWith("\uFEFF")) &&
    !/[\r\n]/.test(source[lineStart - 1])
  )
    return;
  const raw = source.slice(from, to);
  const open = /^(~{3,}|\x60{3,})[ \t]*([^ \t\r\n][^\r\n]*)(?:\r\n?|\n)/.exec(
    raw
  );
  if (!open || fenceLanguageId(open[2]) !== language) return;
  if (lineStart < from) {
    const lines = end.line - start.line - 1;
    if (lines < 1 || lines > FENCE_LIMIT.single + 1) return;
    const body = checkedIndentedFence(raw, from - lineStart, lines, node.value);
    if (!body?.closingOffset || body.value.length > FENCE_LIMIT.single) return;
    const close = /^ {0,3}(~+|\x60+)[ \t]*$/.exec(
      raw.slice(body.closingOffset)
    );
    if (close?.[1].startsWith(open[1])) return { value: body.value, language };
    return;
  }
  if (!raw.startsWith(node.value, open[0].length)) return;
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
  folds: Pick<ReadingHeadingFolds, "subscribe"> | undefined,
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
  const candidates = new Map<Element, Candidate>();
  const visible = new Set<Candidate>();
  const valid = ({ id, block, pre, text, value, nested }: Candidate) => {
    const owner = pre.parentElement,
      code = pre.firstElementChild;
    const entry = registry.get(block);
    let parent = owner?.parentElement;
    if (nested) {
      if (nestedReadingBody(nested.node) !== pre) return false;
      for (const name of nested.ancestors) {
        if (parent?.localName !== name || parent.hidden) return false;
        parent = parent.parentElement;
      }
    } else if (!isOwnedReadingCodeFoldBody(pre)) return false;
    return (
      entry?.kind === "block" &&
      entry.id === id &&
      block.parentElement === article &&
      !block.hidden &&
      !pre.hidden &&
      parent === block &&
      !!owner &&
      isOwnedReadingCode(owner) &&
      code?.localName === "code" &&
      code.childNodes.length === 1 &&
      code.firstChild === text &&
      (originalFenceText(text) ?? text.data) === value
    );
  };
  function collect(
    node: Tree["children"][number],
    block: HTMLElement,
    id: number,
    container: number | ReadingListPrefix,
    ancestors: readonly string[]
  ) {
    // Follow only the container chains checked by the renderer. Keep the
    // expected DOM path from the code wrapper out to its registered block.
    if (node?.type === "blockquote") {
      const next =
        typeof container === "number" ? container + 1 : quoteInList(container);
      if (!next || (typeof next === "number" && next > maxPrefix)) return;
      const path = ["blockquote", ...ancestors];
      for (const child of node.children) collect(child, block, id, next, path);
      return;
    }
    if (node?.type === "list") {
      if (typeof container === "number" && container !== 0) return;
      const parent = typeof container === "number" ? rootListPrefix : container;
      const path = ["li", node.ordered ? "ol" : "ul", ...ancestors];
      for (const item of node.children) {
        const prefix = readingListPrefix(
          source,
          item.position?.start.offset,
          parent
        );
        if (!prefix) continue;
        for (const child of item.children)
          collect(child, block, id, prefix, path);
      }
      return;
    }
    if (node?.type !== "code") return;
    const from = node.position?.start.offset;
    if (from === undefined) return;
    const pre = container
      ? nestedReadingBody(node)
      : block.firstElementChild?.querySelector("pre");
    if (!pre || (!container && !isOwnedReadingCodeFoldBody(pre))) return;
    const text = pre.firstElementChild?.firstChild;
    if (text?.nodeType !== 3) return;
    const body = readerFenceText(node, source, container);
    if (!body) return;
    candidates.set(pre, {
      id,
      from,
      block,
      nested: container ? { node, ancestors } : undefined,
      pre,
      text: text as Text,
      ...body,
    });
  }
  for (const block of article.children) {
    const entry = registry.get(block as HTMLElement);
    if (entry?.kind === "block")
      collect(tree.children[entry.id], block as HTMLElement, entry.id, 0, []);
  }
  if (!candidates.size) return;
  let batch: Candidate[] = [];
  const client = createFenceModules(load)();
  let disposed = false;
  // A stable slot per visible block isolates registration failures even
  // when two blocks use the same colour. Only the active batch holds ranges.
  const painted = new Map<Candidate, Painting>();
  function release(key: string, mark: Highlight) {
    try {
      if (highlights.get(key) === mark) highlights.delete(key);
    } catch {
      // Even if the registry is unavailable, drop our own live ranges.
      try {
        mark.clear?.();
      } catch {
        // A broken mark must not prevent cleanup of the remaining slots.
      }
    }
  }
  let revision = 0;
  function retain(keep: Candidate[]) {
    const turn = revision;
    for (const [item, state] of painted) {
      if (keep.includes(item)) continue;
      painted.delete(item);
      for (const [key, mark] of state.owned) release(key, mark);
      // A registry callback may have started a newer viewport.
      if (turn !== revision) return;
    }
  }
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
        if (!name || (item.colorFailures?.get(name) ?? 0) >= maxAttempts)
          continue;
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
  function paint(item: Candidate, state: Painting) {
    if (state.painting || disposed) return;
    state.painting = true;
    try {
      paintPending(item, state);
    } finally {
      state.painting = false;
    }
  }
  function paintPending(item: Candidate, state: Painting) {
    const active = () =>
      !disposed && painted.get(item) === state && current() && valid(item);
    if (state.retryRow) {
      try {
        state.pending = rangesFor(item, state.retryRow);
        state.retryRow = undefined;
        item.rangeFailures = 0;
      } catch {
        item.rangeFailures = (item.rangeFailures ?? 0) + 1;
        if (item.rangeFailures >= maxAttempts) {
          item.unavailable = true;
          state.retryRow = undefined;
        }
        return;
      }
    }
    for (const [name, ranges] of state.pending) {
      if (!active()) return;
      const key = "agentic-code-" + name + (state.slot ? "-" + state.slot : "");
      let mark: Highlight | undefined;
      try {
        mark = new Mark(...ranges);
        mark.priority = -1; // Reader find (priority 0) always wins.
        if (!active()) return;
        if (highlights.has(key)) throw Error("Occupied highlight slot");
        highlights.set(key, mark);
        if (!active()) {
          release(key, mark);
          return;
        }
        state.owned.set(key, mark);
        item.colorFailures?.delete(name);
      } catch {
        if (mark) release(key, mark);
        const counts = (item.colorFailures ??= new Map<string, number>());
        const attempts = (counts.get(name) ?? 0) + 1;
        counts.set(name, attempts);
        if (attempts < maxAttempts) continue;
      }
      state.pending.delete(name);
    }
    if (!state.pending.size && !state.owned.size && item.colorFailures?.size)
      item.unavailable = true;
  }
  function refresh() {
    if (disposed) return;
    const turn = ++revision;
    const next: Candidate[] = [];
    const selection = fenceSelection(next);
    if (current())
      for (const item of [...visible].sort((a, b) => a.from - b.from)) {
        if (!valid(item)) continue;
        selection.add(item, item.value.length);
        if (selection.full()) break;
      }
    selection.finish();
    const unchanged =
      batch.length === next.length &&
      next.every((item, i) => batch[i] === item);
    // An observer triggered during release can return to the previous
    // viewport after one of its blocks has already been removed.
    if (!unchanged) batch = [];
    retain(next);
    for (const [item, state] of painted) {
      if (disposed || turn !== revision) return;
      if (state.retryRow || state.pending.size) paint(item, state);
    }
    if (disposed || turn !== revision) return;
    if (next.length && (!current() || !next.every(valid))) {
      batch = [];
      client.cancel();
      retain([]);
      return;
    }
    if (!next.length) return client.cancel();
    if (unchanged && !client.needsRetry()) return;
    batch = next;
    const live = () => {
      if (disposed || batch !== next) return false;
      if (current() && next.every(valid)) return true;
      batch = [];
      client.cancel();
      retain([]);
      return false;
    };
    client.run(
      next.map((item) => item.value),
      next.map((item) => item.language),
      live,
      (rows) => {
        for (const [i, row] of rows.entries()) {
          if (!live()) return;
          const item = next[i];
          if (!row || painted.has(item)) continue;
          const used = new Set([...painted.values()].map((s) => s.slot));
          let slot = 0;
          while (used.has(slot)) slot++;
          const state: Painting = {
            slot,
            retryRow: row,
            pending: new Map(),
            owned: new Map(),
          };
          painted.set(item, state);
          paint(item, state);
          if (!live()) return;
        }
      },
      {
        document: tree,
        positions: next.map((item) => item.from),
        completed: next.map((item) => painted.has(item) || !!item.unavailable),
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
  const unsubscribe = folds?.subscribe(() => {
    refresh();
  });
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    observer.disconnect();
    unsubscribe?.();
    client.cancel();
    retain([]);
    batch = [];
    win.removeEventListener("pagehide", dispose);
  };
  win.addEventListener("pagehide", dispose, { once: true });
  return dispose;
}
