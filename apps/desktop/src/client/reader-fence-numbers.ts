import type { parseReadingMarkdown } from "./canonical-parser";
import {
  isOwnedReadingCode,
  originalFenceText,
} from "./reading-code-ownership";
import { readingFenceLines, readingFenceValue } from "./reading-fence-lines";
import {
  isOwnedReadingCodeFoldBody,
  type ReadingHeadingFolds,
} from "./reading-heading-folds";
import { firstReadingBlock } from "./reading-position";
import type { ReadingSearchRegistry } from "./reading-search-registry";

type Tree = ReturnType<typeof parseReadingMarkdown>;

// Work in UTF-16 offsets in the single existing Text, never Markdown offsets.
// Don't guess a row if the decoded text still disagrees with the source.
export function readerRowStarts(value: string, count: number) {
  if (!Number.isSafeInteger(count) || count <= 0 || count > value.length + 1)
    return;
  const starts = new Int32Array(count);
  let row = 1;
  for (let i = 0; i < value.length; i++) {
    if (value[i] !== "\r" && value[i] !== "\n") continue;
    if (value[i] === "\r" && value[i + 1] === "\n") i++;
    if (row >= count) return;
    starts[row++] = i + 1;
  }
  if (row !== count) return;
  // Store the following nonempty row as a negative index for each blank
  // run. A viewport probe must never walk to the end of a long blank run.
  let next = count - 1;
  for (let i = count - 1; i >= 0; i--) {
    const char = value[starts[i]];
    if (char === "\r" || char === "\n") starts[i] = ~next;
    else next = i;
  }
  return starts;
}

// Empty rows have no glyph rect. Interpolate backwards from the next row,
// or from the end of the pre (including its CSS final line box).
export function visibleReaderRows(
  starts: Int32Array,
  value: string,
  height: number,
  step: number,
  from: number,
  to: number,
  glyph: (at: number) => number
) {
  const result: { number: number; center: number }[] = [];
  if (!(step > 0 && height > 0 && to > from)) return result;
  const limit = Math.min(512, Math.ceil((to - from) / step) + 2);
  let invalid = false;
  const top = (row: number) => {
    const next = starts[row] < 0 ? ~starts[row] : row;
    const offset = starts[next];
    const y = offset === value.length ? height - step : glyph(offset);
    if (!Number.isFinite(y)) invalid = true;
    return y - (next - row) * step;
  };
  let row = firstReadingBlock(starts.length, (i) => top(i) + step > from);
  let previous = -Infinity;
  for (; row < starts.length; row++) {
    const y = top(row);
    if (invalid || y <= previous || result.length >= limit) return [];
    if (y >= to) break;
    previous = y;
    result.push({ number: row + 1, center: y + step / 2 });
  }
  return result;
}

export function bindReaderFenceNumbers(
  article: HTMLElement,
  source: string,
  tree: Tree,
  registry: Pick<ReadingSearchRegistry, "get">,
  folds: Pick<ReadingHeadingFolds, "themeVisible" | "subscribe">,
  current: () => boolean
) {
  const doc = article.ownerDocument;
  const win = doc.defaultView;
  const host = article.parentElement;
  if (!win?.ResizeObserver || !host || !current()) return;
  const layer = doc.createElement("div");
  layer.className = "reader-fence-numbers";
  layer.setAttribute("aria-hidden", "true");
  let digits = 2;
  for (const node of tree.children)
    if (node.type === "code" && node.position)
      digits = Math.max(
        digits,
        String(node.position.end.line - node.position.start.line).length
      );
  host.style.setProperty("--number-width", digits + "ch");
  host.classList.add("reader-numbered");
  host.append(layer);
  const cache = new WeakMap<
    HTMLElement,
    { starts: Int32Array; value: string } | null
  >();
  const range = doc.createRange();
  let frame = 0,
    disposed = false;
  const draw = () => {
    frame = 0;
    if (disposed) return;
    if (!current()) return dispose();
    const blocks = folds.themeVisible() ?? article.children;
    const bottom = doc.documentElement.clientHeight;
    const origin = layer.getBoundingClientRect();
    const next = doc.createDocumentFragment();
    const first = firstReadingBlock(
      blocks.length,
      (index) => blocks[index].getBoundingClientRect().bottom > 0
    );
    for (let index = first; index < blocks.length; index++) {
      const block = blocks[index] as HTMLElement;
      if (block.getBoundingClientRect().top >= bottom) break;
      const entry = registry.get(block);
      if (entry?.kind !== "block" || block.parentElement !== article) continue;
      const node = tree.children[entry.id];
      const owner = block.firstElementChild;
      if (node?.type !== "code" || !owner || !isOwnedReadingCode(owner))
        continue;
      const pre = owner.querySelector("pre");
      if (!pre || pre.hidden || !isOwnedReadingCodeFoldBody(pre)) continue;
      const code = pre.firstElementChild;
      const text = code?.firstChild;
      if (
        code?.localName !== "code" ||
        (text && (text.nodeType !== 3 || text.nextSibling))
      )
        continue;
      const box = pre.getBoundingClientRect();
      if (box.bottom <= 0 || box.top >= bottom) continue;
      if (!cache.has(pre)) {
        const count = readingFenceLines(node, source);
        const value = readingFenceValue(node, source, count);
        const actual = text
          ? (originalFenceText(text as Text) ?? text.nodeValue)
          : "";
        if (actual !== value) continue;
        const starts = readerRowStarts(value, count);
        cache.set(pre, starts ? { starts, value } : null);
      }
      const layout = cache.get(pre);
      if (layout?.value.length !== (text ? (text as Text).length : 0)) continue;
      const step = parseFloat(win.getComputedStyle(pre).lineHeight);
      const rows = visibleReaderRows(
        layout.starts,
        layout.value,
        box.height,
        step,
        -box.top,
        bottom - box.top,
        (at) => {
          range.setStart(text!, at);
          range.setEnd(text!, at + 1);
          const rect = range.getBoundingClientRect();
          if (!rect.height) return NaN;
          return rect.top + (rect.height - step) / 2 - box.top;
        }
      );
      for (const row of rows) {
        const label = doc.createElement("span");
        label.dataset.number = String(row.number);
        label.style.left = box.left - origin.left + "px";
        label.style.top = box.top - origin.top + row.center + "px";
        next.append(label);
      }
    }
    layer.replaceChildren(next);
  };
  const schedule = () => {
    if (!disposed && !frame) frame = win.requestAnimationFrame(draw);
  };
  const observer = new win.ResizeObserver(schedule);
  observer.observe(article);
  observer.observe(host);
  const themes = new win.MutationObserver(schedule);
  themes.observe(doc.body, { attributeFilter: ["data-reading-theme"] });
  const unsubscribe = folds.subscribe(schedule);
  win.addEventListener("scroll", schedule, { passive: true });
  win.addEventListener("resize", schedule);
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    win.cancelAnimationFrame(frame);
    observer.disconnect();
    themes.disconnect();
    unsubscribe();
    win.removeEventListener("scroll", schedule);
    win.removeEventListener("resize", schedule);
    win.removeEventListener("pagehide", dispose);
    layer.remove();
    host.classList.remove("reader-numbered");
    host.style.removeProperty("--number-width");
  };
  win.addEventListener("pagehide", dispose, { once: true });
  schedule();
  return dispose;
}
