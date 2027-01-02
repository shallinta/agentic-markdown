import { useCallback, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";

import { createCurrentCanonical } from "../client/current-canonical";
import ReaderWorker from "../client/current-canonical.worker?worker&inline";
import { bindReaderFenceNumbers } from "../client/reader-fence-numbers";
import { bindReaderFences } from "../client/reader-fences";
import { readerImageCandidates } from "../client/reader-image-candidate";
import { createReaderImageReceiver, type ReaderImageReceiver } from "../client/reader-image-receiver";
import { createReadingHeadingFolds, type ReadingHeadingFolds } from "../client/reading-heading-folds";
import { isReadingFence, type ReadingHeadingProjection } from "../client/reading-heading-structure";
import { firstReadingBlock } from "../client/reading-position";
import { createReadingSearchRegistry, type ReadingSearchRegistry } from "../client/reading-search-registry";
import { copyReadingSelection } from "../client/reading-selection-copy";
import { READING_THEMES, type ReadingThemeId } from "../client/reading-theme";
import "../reading-themes/content.css";
import "../reading-themes/ink/theme.css";
import "../reading-themes/paper/theme.css";
import {
  auditReadingContent,
  commonmarkContent,
  isControlledReadingElement,
} from "../security/commonmark-content";
import { decodeReaderSnapshotDelivery, READER_FENCE_NUMBERS_EVENT, READER_SNAPSHOT_EVENT } from "../shared/reader-snapshot";

import { ReaderFind } from "./reader-find";

import "./reader.css";

const fixture = {
  documentId: "reader-lab-fixture",
  revision: 1,
  identity: {},
  text: [
    "# 阅读子窗样本",
    "",
    "这是 **独立阅读** 的固定样本 📖。",
    "",
    "> 这是一段引用。",
    "",
    "- [x] 已完成的任务",
    "- [ ] 待读的任务",
    "",
    "```js",
    'const text = "你好";',
    "```",
    "",
    "[固定链接](https://reader-fixture.invalid/) ![固定图片](https://reader-fixture.invalid/image.png)",
    "",
    "<script>globalThis.__readerFixtureExecuted = true</script>",
    "",
    '<div onclick="globalThis.__readerFixtureExecuted = true">不可信 HTML 样本</div>',
  ].join("\n"),
};

function readProperty(value: unknown, key: string): unknown {
  if ((typeof value === "object" && value !== null) || typeof value === "function") {
    const property: unknown = Reflect.get(value, key);
    return property;
  }
}

function checkBridge(name: string, handlerName: string) {
  const present = name in window;
  try {
    const alias = readProperty(window, name);
    const handlers = readProperty(readProperty(window, "webkit"), "messageHandlers");
    const handler = readProperty(handlers, handlerName);
    // The sandboxed preload can initialize an alias to undefined.
    return {
      clear: alias === undefined && handler === undefined,
      details: `${Number(present)}/${typeof alias}/${typeof handler}`,
    };
  } catch {
    return { clear: false, details: `${Number(present)}/unavailable` };
  }
}

function Reader({ content, label, experimental, retainVerifiedArticle, searchRegistry, current, folds, bindFences }: {
  content: ReactNode;
  label: string;
  experimental: boolean;
  retainVerifiedArticle?: (element: HTMLElement | null) => void;
  searchRegistry?: ReadingSearchRegistry;
  current?: () => boolean;
  folds?: ReadingHeadingFolds;
  bindFences?: (article: HTMLElement) => (() => void) | undefined;
}) {
  const [auditResult, setAuditResult] = useState<{ safe: boolean; details: string }>();
  const [theme, setTheme] = useState<ReadingThemeId>("paper");
  const [copyNotice, setCopyNotice] = useState("");
  const article = useRef<HTMLElement>(null);
  const themeControls = useRef<HTMLDivElement>(null);
  const audit = useCallback((element: HTMLElement | null) => {
    article.current = element;
    retainVerifiedArticle?.(null);
    if (!element) {
      folds?.bind(null);
      return;
    }
    const domSafe = auditReadingContent(element).safe;
    const executed = "__readerFixtureExecuted" in globalThis;
    const internal = checkBridge("__electrobunInternalBridge", "internalBridge");
    const host = checkBridge("__electrobunHostBridge", "hostBridge");
    const legacy = checkBridge("__electrobunBunBridge", "bunBridge");
    const boundarySafe = domSafe && !executed && internal.clear && host.clear && legacy.clear;
    const foldSafe = !folds || (boundarySafe && folds.bind(element));
    const safe = boundarySafe && foldSafe;
    if (safe) retainVerifiedArticle?.(element);
    const unexpected = domSafe ? undefined : [...element.querySelectorAll("*")]
      .find((node) => !isControlledReadingElement(node));
    const first = unexpected
      ? `${unexpected.localName}[${unexpected.getAttributeNames().join(",")}]`
      : "none";
    setAuditResult({
      safe,
      details: [
        `DOM=${Number(domSafe)} first=${first} script=${Number(executed)} folds=${Number(foldSafe)}`,
        `internal=${internal.details}`,
        `host=${host.details}`,
        `legacy=${legacy.details}`,
      ].join(" "),
    });
  }, [folds, retainVerifiedArticle]);
  const safe = auditResult?.safe;
  useLayoutEffect(() => {
    if (article.current && safe && !experimental) return bindFences?.(article.current);
  }, [bindFences, experimental, safe]);
  useLayoutEffect(() => {
    const element = article.current;
    if (!element || experimental || !safe || !current) return;
    const onCopy = (event: ClipboardEvent) => {
      if (!current()) return;
      const result = copyReadingSelection(event, element, searchRegistry);
      if (result === "ignored") return;
      setCopyNotice(result === "plain" ? "富文本不可用，已复制纯文本。" :
        result === "failed" ? "无法完整复制选区，请缩小选区后重试。" : "");
    };
    const dispose = () => {
      document.removeEventListener("copy", onCopy, true);
      window.removeEventListener("pagehide", dispose);
    };
    document.addEventListener("copy", onCopy, true);
    window.addEventListener("pagehide", dispose, { once: true });
    return dispose;
  }, [current, experimental, safe, searchRegistry]);
  const selectTheme = (id: string) => {
    if ((id !== "paper" && id !== "ink") || document.body.dataset.readingTheme === id) return;
    const scroller = document.scrollingElement;
    const scrollTop = scroller?.scrollTop ?? 0;
    const viewportTop = () => Math.max(0, themeControls.current?.getBoundingClientRect().bottom ?? 0);
    const top = viewportTop();
    const visible = folds?.themeVisible();
    const blocks = article.current?.children;
    const blockAt = (index: number) => visible ? visible[index] : blocks?.item(index);
    const block = blockAt(firstReadingBlock(visible?.length ?? blocks?.length ?? 0, (index) =>
      (blockAt(index)?.getBoundingClientRect().bottom ?? 0) > top
    ));
    const offset = block?.hasAttribute("data-reading-from")
      ? block.getBoundingClientRect().top - top
      : undefined;
    const ratio = scroller ? scrollTop / Math.max(1, scroller.scrollHeight - scroller.clientHeight) : 0;

    document.body.setAttribute("data-reading-theme", id);
    setTheme(id);
    if (!scroller || scrollTop <= 0) return;
    const nextTop = block && offset !== undefined
      ? scroller.scrollTop + block.getBoundingClientRect().top - viewportTop() - offset
      : ratio * Math.max(0, scroller.scrollHeight - scroller.clientHeight);
    scroller.scrollTo(scroller.scrollLeft, nextTop);
  };
  if (auditResult?.safe === false && !experimental) {
    return <main><p role="alert">无法安全显示{label}。</p></main>;
  }
  return (
    <main>
      <p role="status">
        {!auditResult
          ? "正在检查只读内容…"
          : auditResult.safe
            ? experimental ? `${label} · 安全检查通过` : label
            : `${label} · 安全检查失败`}
      </p>
      {copyNotice && <p role="status">{copyNotice}</p>}
      {auditResult && !auditResult.safe && <p>{auditResult.details}</p>}
      {!experimental && auditResult?.safe && (
        <div ref={themeControls} className="reader-theme-controls">
          <div className="reader-theme-buttons" role="group" aria-label="阅读主题">
            {READING_THEMES.map(({ id, name }) => (
              <button
                key={id}
                type="button"
                aria-pressed={id === theme}
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => selectTheme(id)}
              >
                {name}
              </button>
            ))}
          </div>
          {searchRegistry && current && (
            <ReaderFind article={article} toolbar={themeControls} registry={searchRegistry} current={current} theme={theme} folds={folds} />
          )}
        </div>
      )}
      <article ref={audit} tabIndex={experimental ? undefined : -1} hidden={!experimental && !auditResult?.safe}>{content}</article>
    </main>
  );
}

function renderReadingContent(root: Root, source: typeof fixture, label: string, experimental: boolean, imageReceiver?: ReaderImageReceiver) {
  const searchRegistry = experimental ? undefined : createReadingSearchRegistry();
  const canonical = createCurrentCanonical(
    () => source,
    () => new ReaderWorker(),
    "reading-legacy"
  );
  let closed = false;
  window.addEventListener("pagehide", () => {
    closed = true;
    canonical.dispose();
    searchRegistry?.dispose();
  }, { once: true });
  root.render(<p role="status">正在解析{label}…</p>);
  void canonical.request().then((result) => {
    if (closed) return;
    if (!result || !canonical.isCurrent(result)) {
      imageReceiver?.close();
      root.render(<p role="alert">无法解析{label}。</p>);
      return;
    }
    let verifiedArticle: HTMLElement | null = null;
    const retainVerifiedArticle = experimental ? undefined : (element: HTMLElement | null) => {
      verifiedArticle = element;
    };
    const current = experimental ? undefined : () =>
      !closed && verifiedArticle?.isConnected === true && canonical.isCurrent(result);
    const nodes = current && imageReceiver ? readerImageCandidates(result.tree, source.text.length).map(({ node }) => node) : undefined;
    const snapshotImages = nodes && current && imageReceiver?.setTargets(nodes)
      ? { nodes, receiver: imageReceiver, current }
      : undefined;
    if (!snapshotImages) imageReceiver?.close();
    const headingProjection: ReadingHeadingProjection | undefined =
      searchRegistry && result.tree.children.some((node) => node.type === "heading" || isReadingFence(node, source.text))
        ? { blocks: [], sections: [] }
        : undefined;
    const folds = headingProjection && searchRegistry
      ? createReadingHeadingFolds(headingProjection, searchRegistry)
      : undefined;
    const content = commonmarkContent(result.tree, source.text, undefined, current,
      searchRegistry, snapshotImages, headingProjection, folds);
    const hasTopFences = headingProjection?.blocks.some(block => block.codeFoldable);
    const hasContainers = result.tree.children.some(node => node.type === "blockquote" || node.type === "list");
    root.render(
      <Reader
        content={content}
        label={label}
        experimental={experimental}
        retainVerifiedArticle={retainVerifiedArticle}
        searchRegistry={searchRegistry}
        current={current}
        bindFences={current && searchRegistry && (hasTopFences || hasContainers)
          ? element => {
            const colors = bindReaderFences(element, source.text, result.tree, searchRegistry, folds, current);
            if (!folds || !hasTopFences) return colors;
            const release = followFenceNumbers(() =>
              bindReaderFenceNumbers(element, source.text, result.tree, searchRegistry, folds, current)
            );
            return () => { release(); colors?.(); };
          }
          : undefined}
        folds={headingProjection?.sections.length || hasTopFences ? folds : undefined}
      />
    );
  });
}

// A preference can arrive before the snapshot or while its worker parses.
let numbersEnabled = false;
let refreshNumbers: (() => void) | undefined;
function followFenceNumbers(bind: () => (() => void) | undefined) {
  let remove: (() => void) | undefined;
  const refresh = () => {
    if (numbersEnabled) remove ??= bind();
    else {
      remove?.();
      remove = undefined;
    }
  };
  refreshNumbers = refresh;
  refresh();
  return () => {
    if (refreshNumbers === refresh) refreshNumbers = undefined;
    remove?.();
  };
}

function waitForSnapshot(root: Root) {
  const update = (event: Event) => {
    if (!(event instanceof CustomEvent) || typeof event.detail !== "boolean") return;
    numbersEnabled = event.detail;
    refreshNumbers?.();
  };
  window.addEventListener(READER_FENCE_NUMBERS_EVENT, update);
  window.addEventListener("pagehide", () => {
    window.removeEventListener(READER_FENCE_NUMBERS_EVENT, update);
    refreshNumbers = undefined;
  }, { once: true });
  const removeReceiver = () => {
    window.clearTimeout(timer);
    window.removeEventListener(READER_SNAPSHOT_EVENT, receive);
    window.removeEventListener("pagehide", removeReceiver);
  };
  const receive = (event: Event) => {
    removeReceiver();
    const snapshot = decodeReaderSnapshotDelivery(event instanceof CustomEvent ? event.detail : undefined);
    if (!snapshot) {
      root.render(<p role="alert">阅读快照无效。</p>);
      return;
    }
    const imageReceiver = snapshot.deliveryId
      ? createReaderImageReceiver(window, snapshot.deliveryId) : undefined;
    const label = snapshot.kind === "buffer" ? "未保存快照" : "已保存版本";
    renderReadingContent(root, { documentId: "reader-snapshot", revision: 1, identity: {}, text: snapshot.text }, label, false, imageReceiver);
  };
  const timer = window.setTimeout(() => {
    removeReceiver();
    root.render(<p role="alert">未收到阅读快照。</p>);
  }, 5000);
  window.addEventListener(READER_SNAPSHOT_EVENT, receive, { once: true });
  window.addEventListener("pagehide", removeReceiver, { once: true });
  root.render(<p role="status">等待阅读快照…</p>);
}

const container = document.getElementById("root");
if (container) {
  const root = createRoot(container);
  if (container.hasAttribute("data-reader-snapshot")) waitForSnapshot(root);
  else renderReadingContent(root, fixture, "只读样本", true);
}
