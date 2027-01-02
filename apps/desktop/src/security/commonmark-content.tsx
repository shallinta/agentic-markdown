import { createElement, type ReactNode } from "react";

import { CALLOUT_PRESENTATION, readCallout } from "../client/callout-extension";
import type { parseCanonicalMarkdown } from "../client/canonical-parser";
import type { LocalImages } from "../client/local-images";
import type { ReaderImageReceiver } from "../client/reader-image-receiver";
import { isOwnedReadingCode } from "../client/reading-code-ownership";
import { listInQuote, nestedReadingFence, quoteInList, readingFenceLines, readingFenceValue, readingListPrefix, type ReadingListPrefix } from "../client/reading-fence-lines";
import { isOwnedReadingFoldBlock, isOwnedReadingFoldButton, isOwnedReadingCodeFoldButton, isOwnedReadingCodeFoldBody, type ReadingHeadingFolds } from "../client/reading-heading-folds";
import { isReadingFence, readingHeadingSections, type ReadingHeadingProjection, type ReadingRootBlock } from "../client/reading-heading-structure";
import type { ReadingSearchRegistry } from "../client/reading-search-registry";
import { ReadingCode } from "../components/reading-code";
import { ReadingHtmlBlock } from "../components/reading-html-block";
import {
  ReadingImage,
  ReadingImagePlaceholder,
  ReadingSnapshotImage,
} from "../components/reading-image";
import { MAX_IMAGE_BYTES, MAX_IMAGE_PIXELS } from "../shared/local-images";

import {
  MAX_HTML_DOCUMENT_SOURCE,
  MAX_HTML_DOCUMENT_BLOCKS,
} from "./reading-html";

type Tree = ReturnType<typeof parseCanonicalMarkdown>;
type Node = Tree | Tree["children"][number];

const tableClass = "w-full border-collapse text-sm";
const tableScrollClass = "my-4 max-w-full overflow-x-auto";
const cellClasses = {
  left: "border-border border px-3 py-2 text-left align-top",
  center: "border-border border px-3 py-2 text-center align-top",
  right: "border-border border px-3 py-2 text-right align-top",
} as const;

/** No HTML input API, arbitrary props, URL attributes or resource-bearing elements. */
export function commonmarkContent(
  tree: Tree,
  source: string,
  images?: LocalImages,
  codeCurrent?: () => boolean,
  search?: ReadingSearchRegistry,
  snapshotImages?: { nodes: readonly object[]; receiver: ReaderImageReceiver; current: () => boolean },
  headingProjection?: ReadingHeadingProjection,
  folds?: ReadingHeadingFolds
): ReactNode {
  let foldableCodes: Set<number> | undefined;
  let work = 0;
  let definitionWork = 0;
  let htmlSource = 0;
  let htmlBlocks = 0;
  const definitions = new Map<string, string>();
  function collect(node: Node, depth = 0) {
    if (++definitionWork > 100000 || depth > 128)
      throw Error("Presentation budget");
    if (
      node.type === "definition" &&
      !definitions.has(node.identifier.toUpperCase())
    )
      definitions.set(node.identifier.toUpperCase(), node.url);
    if ("children" in node)
      for (const child of node.children) collect(child, depth + 1);
  }
  const raw = (node: Node) => {
    const from = node.position?.start.offset,
      to = node.position?.end.offset;
    if (
      from === undefined ||
      to === undefined ||
      from < 0 ||
      to < from ||
      to > source.length
    )
      throw Error("Missing source range");
    return source.slice(from, to);
  };
  const render = (
    node: Node,
    depth: number,
    key: number,
    flow = false,
    quoteDepth = 0,
    list?: ReadingListPrefix
  ): ReactNode => {
    if (++work > 100000 || depth > 128) throw Error("Presentation budget");
    const children = (prefix?: ReadingListPrefix) =>
      "children" in node
        ? node.children.map((child, index) =>
            render(
              child,
              depth + 1,
              index,
              node.type === "root" ||
                node.type === "blockquote" ||
                node.type === "listItem",
              node.type === "blockquote" && quoteDepth === depth ? depth + 1 : 0,
              prefix
            )
          )
        : [];
    switch (node.type) {
      case "table": {
        const columns = node.children[0]?.children.length ?? 0;
        const rows = node.children.length;
        // Charge generated cells too, before allocating any row/cell arrays.
        // The render entry counts the wrapper; reserve table, sections and rows.
        const structure = 3 + rows;
        const remaining = 100000 - work - structure;
        if (
          !columns ||
          depth + 4 > 128 ||
          remaining < 0 ||
          columns > Math.floor(remaining / rows)
        )
          throw Error("Presentation budget");
        work += structure + rows * columns;
        const row = (value: (typeof node.children)[number], index: number) => (
          <tr key={index}>
            {Array.from({ length: columns }, (_, column) => {
              const cell = value.children[column];
              const align = node.align?.[column];
              const className =
                cellClasses[
                  align === "center" || align === "right" ? align : "left"
                ];
              const content = cell?.children.map((child, childIndex) =>
                render(child, depth + 5, childIndex)
              );
              return index === 0 ? (
                <th key={column} scope="col" className={className}>
                  {content}
                </th>
              ) : (
                <td key={column} className={className}>
                  {content}
                </td>
              );
            })}
          </tr>
        );
        return (
          <div key={key} className={tableScrollClass}>
            <table className={tableClass}>
              <thead>{row(node.children[0], 0)}</thead>
              <tbody>
                {node.children
                  .slice(1)
                  .map((value, index) => row(value, index + 1))}
              </tbody>
            </table>
          </div>
        );
      }
      case "text":
        return node.value;
      case "root":
        return children();
      case "paragraph":
        return (
          <p key={key} className="my-3 leading-7">
            {children()}
          </p>
        );
      case "heading":
        return createElement(
          ["h1", "h2", "h3", "h4", "h5", "h6"][node.depth - 1] ?? "p",
          { key, className: "my-4 text-xl font-semibold leading-relaxed" },
          children()
        );
      case "blockquote": {
        const callout = depth === 0 ? readCallout(node, source) : undefined;
        if (callout) {
          // Extra title and icon are charged before creating their elements.
          if (work + 2 > 100000 || depth + 2 > 128)
            throw Error("Presentation budget");
          work += 2;
          if (node.children.length > 100000 - work)
            throw Error("Presentation budget");
          const presentation = CALLOUT_PRESENTATION[callout.type];
          return (
            <blockquote key={key} className={presentation.className}>
              <p className="reading-callout-title">
                <span className="reading-callout-icon">
                  {presentation.icon}
                </span>{" "}
                {presentation.title}
              </p>
              {node.children.map((child, index) => {
                if (index !== 0 || child.type !== "paragraph")
                  return render(child, depth + 1, index, true, 1);
                const first = child.children[0];
                if (first?.type !== "text") throw Error("Callout prefix");
                // Presentation only: do not clone/rewrite AST nodes or their positions.
                const value = first.value.slice(callout.textPrefix);
                if (!value && child.children.length === 1) return null;
                if (
                  work + 2 + child.children.length - 1 > 100000 ||
                  depth + 2 > 128
                )
                  throw Error("Presentation budget");
                work += 2;
                return (
                  <p key={index} className="my-3 leading-7">
                    {value}
                    {child.children.map((inline, inlineIndex) =>
                      inlineIndex === 0
                        ? null
                        : render(inline, depth + 2, inlineIndex)
                    )}
                  </p>
                );
              })}
            </blockquote>
          );
        }
        return (
          <blockquote
            key={key}
            className="bg-muted/50 text-muted-foreground my-4 border-l-4 px-4 py-1"
          >
            {children(list && quoteInList(list))}
          </blockquote>
        );
      }
      case "list": {
        const parent = depth === quoteDepth ? listInQuote(quoteDepth) : list;
        return node.ordered ? (
          <ol
            key={key}
            start={Number.isSafeInteger(node.start) ? node.start! : 1}
            className="my-3 list-decimal pl-7"
          >
            {children(parent)}
          </ol>
        ) : (
          <ul key={key} className="my-3 list-disc pl-7">
            {children(parent)}
          </ul>
        );
      }
      case "listItem":
        return (
          <li key={key}>
            {typeof node.checked === "boolean" ? (
              <span className="reading-task-status">
                {node.checked ? "☑ 已完成：" : "☐ 未完成："}
              </span>
            ) : null}
            {children(list && readingListPrefix(source, node.position?.start.offset, list))}
          </li>
        );
      case "emphasis":
        return <em key={key}>{children()}</em>;
      case "strong":
        return <strong key={key}>{children()}</strong>;
      case "delete":
        return <del key={key}>{children()}</del>;
      case "inlineCode":
        return (
          <code key={key} className="bg-muted rounded px-1 font-mono">
            {node.value.replace(/\r\n|\r|\n/g, " ")}
          </code>
        );
      case "break":
        return <br key={key} />;
      case "thematicBreak":
        return <hr key={key} className="my-5 w-full border-t" />;
      case "definition":
        return null;
      case "link":
      case "linkReference":
        return (
          <span
            key={key}
            className="underline decoration-dotted"
            title="链接打开尚未接入"
          >
            {children()}
          </span>
        );
      case "image":
      case "imageReference":
        if (snapshotImages?.nodes.includes(node))
          return <ReadingSnapshotImage key={key} node={node} receiver={snapshotImages.receiver}
            current={snapshotImages.current} alt={node.alt || ""} search={search} />;
        if (images) {
          const reference =
            node.type === "image"
              ? node.url
              : definitions.get(node.identifier.toUpperCase());
          if (reference !== undefined)
            return (
              <ReadingImage
                key={key}
                reference={reference}
                alt={node.alt || ""}
                images={images}
                search={search}
              />
            );
        }
        return (
          <ReadingImagePlaceholder
            key={key}
            alt={node.alt || ""}
            search={search}
          />
        );
      case "html":
        if (flow) {
          const source = raw(node);
          htmlSource += source.length;
          htmlBlocks++;
          return (
            <ReadingHtmlBlock
              key={key}
              source={source}
              search={search}
              reason={
                htmlBlocks > MAX_HTML_DOCUMENT_BLOCKS
                  ? "HTML 正文累计超过安全块数限制，保留原文"
                  : htmlSource > MAX_HTML_DOCUMENT_SOURCE
                    ? "HTML 正文累计超过安全源长限制，保留原文"
                    : source !== node.value
                      ? "HTML 块范围需要规范化，本片保留原文"
                      : undefined
              }
            />
          );
        }
        return (
          <code
            key={key}
            title="行内 HTML 保留原文"
            className="bg-muted break-words whitespace-pre-wrap"
          >
            {raw(node)}
          </code>
        );
      case "code": {
        const fold = folds && depth === 0 && foldableCodes?.has(key)
          ? { id: key, controller: folds, lines: readingFenceLines(node, source) }
          : undefined;
        // Entry charges the wrapper; reserve its five fixed generated elements.
        work += fold ? 6 : 5;
        if (work > 100000 || depth + 2 > 128)
          throw Error("Presentation budget");
        const container = list ?? quoteDepth;
        const nested = container ? nestedReadingFence(node, source, container) : undefined;
        return (
          <ReadingCode
            key={key}
            value={fold ? readingFenceValue(node, source, fold.lines) : nested?.value ?? node.value}
            nestedFence={nested ? node : undefined}
            language={node.lang}
            current={codeCurrent}
            fold={fold}
          />
        );
      }
      default:
        return (
          <code
            key={key}
            title="未支持结构，按原文显示"
            className="break-words whitespace-pre-wrap"
          >
            {raw(node)}
          </code>
        );
    }
  };
  try {
    if (headingProjection) { headingProjection.blocks = []; headingProjection.sections = []; }
    let sections: Set<number> | undefined;
    if (headingProjection) {
      const blocks: ReadingRootBlock[] = [];
      for (const [index, node] of tree.children.entries()) {
        if (node.type === "definition") continue;
        if (blocks.length >= 100000) throw Error("Presentation budget");
        blocks.push({ id: index, from: (node.position?.start.offset ?? NaN), to: (node.position?.end.offset ?? NaN),
          ...(node.type === "heading" ? { headingDepth: node.depth } : {}),
          ...(isReadingFence(node, source) ? { codeFoldable: true as const } : {}) });
      }
      const projected = readingHeadingSections(blocks);
      if (projected) {
        headingProjection.blocks = blocks;
        headingProjection.sections = projected;
        sections = new Set(projected.map((section) => section.headingId));
        if (folds) foldableCodes = new Set(blocks.filter((block) => block.codeFoldable).map((block) => block.id));
      }
    }
    if (images) collect(tree);
    const content = tree.children.map((node, index) => {
      if (node.type === "definition") return null;
      raw(node);
      const foldable = !!folds && sections?.has(index) === true;
      return (
        <div
          key={index}
          ref={(element) => {
            if (!element) return;
            const releaseSearch = search?.mount(element, { kind: "block", id: index });
            const releaseFold = headingProjection?.blocks.length ? folds?.registerBlock(index, element) : undefined;
            return () => { releaseSearch?.(); releaseFold?.(); };
          }}
          className={foldable ? "reading-heading-fold" : undefined}
          data-reading-from={node.position!.start.offset}
          data-reading-to={node.position!.end.offset}
        >
          {foldable && <button
            type="button"
            className="reading-heading-toggle"
            aria-label="折叠章节"
            aria-expanded="true"
            ref={(element) => element ? folds.registerButton(index, element) : undefined}
            onClick={() => folds.toggle(index)}
          >▸</button>}
          {render(node, 0, index, true)}
        </div>
      );
    });
    return content;
  } catch {
    if (headingProjection) { headingProjection.blocks = []; headingProjection.sections = []; }
    return (
      <div
        ref={(element) =>
          element ? search?.mount(element, { kind: "block", id: 0 }) : undefined
        }
      >
        <p role="status">阅读结构无法安全呈现，已保留完整原文。</p>
        <pre className="break-words whitespace-pre-wrap">{source}</pre>
      </div>
    );
  }
}

const tags = new Set([
  "div",
  "p",
  "h1",
  "h2",
  "h3",
  "h4",
  "h5",
  "h6",
  "blockquote",
  "ol",
  "ul",
  "li",
  "em",
  "strong",
  "del",
  "code",
  "br",
  "hr",
  "span",
  "pre",
  "img",
]);
const classes: Record<string, readonly string[]> = {
  p: [
    "my-3 leading-7",
    "text-muted-foreground text-xs",
    "reading-callout-title",
  ],
  h1: ["my-4 text-xl font-semibold leading-relaxed"],
  h2: ["my-4 text-xl font-semibold leading-relaxed"],
  h3: ["my-4 text-xl font-semibold leading-relaxed"],
  h4: ["my-4 text-xl font-semibold leading-relaxed"],
  h5: ["my-4 text-xl font-semibold leading-relaxed"],
  h6: ["my-4 text-xl font-semibold leading-relaxed"],
  blockquote: [
    "bg-muted/50 text-muted-foreground my-4 border-l-4 px-4 py-1",
    ...Object.values(CALLOUT_PRESENTATION).map((value) => value.className),
  ],
  ol: ["my-3 list-decimal pl-7"],
  ul: ["my-3 list-disc pl-7"],
  code: [
    "bg-muted rounded px-1 font-mono",
    "bg-muted break-words whitespace-pre-wrap",
    "break-words whitespace-pre-wrap",
  ],
  hr: ["my-5 w-full border-t"],
  span: [
    "reading-callout-icon",
    "reading-task-status",
    "underline decoration-dotted",
    "text-muted-foreground",
    "reading-image",
  ],
  div: ["bg-muted my-4 rounded p-3", "reading-html", tableScrollClass],
  pre: [
    "font-mono break-words whitespace-pre-wrap",
    "break-words whitespace-pre-wrap",
  ],
};
export function isControlledReadingElement(element: {
  namespaceURI: string | null;
  localName: string;
  attributes: Iterable<{ name: string; value: string }>;
}): boolean {
  if (isCodeElement(element)) return true;
  if (isOwnedReadingFoldButton(element)) {
    const attrs = new Map([...element.attributes].map(({ name, value }) => [name, value]));
    return element.namespaceURI === "http://www.w3.org/1999/xhtml" && element.localName === "button" &&
      attrs.size === 4 && attrs.get("class") === "reading-heading-toggle" && attrs.get("type") === "button" &&
      ((attrs.get("aria-expanded") === "true" && attrs.get("aria-label") === "折叠章节") ||
        (attrs.get("aria-expanded") === "false" && attrs.get("aria-label") === "展开章节"));
  }
  if (
    ["table", "thead", "tbody", "tr", "th", "td"].includes(element.localName)
  ) {
    const attributes = [...element.attributes];
    const tag = element.localName;
    return (
      element.namespaceURI === "http://www.w3.org/1999/xhtml" &&
      (tag === "table"
        ? attributes.length === 1 &&
          attributes[0]?.name === "class" &&
          attributes[0].value === tableClass
        : tag === "th" || tag === "td"
          ? attributes.length === (tag === "th" ? 2 : 1) &&
            attributes.some(
              ({ name, value }) =>
                name === "class" &&
                Object.values(cellClasses).some((allowed) => allowed === value)
            ) &&
            attributes.every(
              ({ name, value }) =>
                name === "class" ||
                (tag === "th" && name === "scope" && value === "col")
            ) &&
            (tag !== "th" ||
              attributes.some(
                ({ name, value }) => name === "scope" && value === "col"
              ))
          : attributes.length === 0)
    );
  }
  if (element.localName === "img") {
    const attributes = new Map(
      [...element.attributes].map(({ name, value }) => [name, value])
    );
    const width = Number(attributes.get("width")),
      height = Number(attributes.get("height"));
    const src = attributes.get("src") ?? "";
    return (
      element.namespaceURI === "http://www.w3.org/1999/xhtml" &&
      [...attributes.keys()].every((name) =>
        ["src", "alt", "width", "height", "decoding", "draggable"].includes(
          name
        )
      ) &&
      attributes.get("decoding") === "async" &&
      attributes.get("draggable") === "false" &&
      Number.isSafeInteger(width) &&
      width > 0 &&
      Number.isSafeInteger(height) &&
      height > 0 &&
      width * height <= MAX_IMAGE_PIXELS &&
      src.length <= Math.ceil(MAX_IMAGE_BYTES / 3) * 4 + 23 &&
      /^data:image\/(png|jpeg);base64,[A-Za-z0-9+/]+={0,2}$/.test(src)
    );
  }
  return (
    element.namespaceURI === "http://www.w3.org/1999/xhtml" &&
    tags.has(element.localName) &&
    [...element.attributes].every((attribute) => {
      if (attribute.name === "hidden")
        return element.localName === "div" && isOwnedReadingFoldBlock(element) && attribute.value === "";
      if (attribute.name === "class" && attribute.value === "reading-heading-fold")
        return element.localName === "div" && isOwnedReadingFoldBlock(element);
      if (attribute.name === "class")
        return classes[element.localName]?.includes(attribute.value) === true;
      if (attribute.name === "title")
        return (
          (element.localName === "span" &&
            attribute.value === "链接打开尚未接入") ||
          (element.localName === "code" &&
            ["行内 HTML 保留原文", "未支持结构，按原文显示"].includes(
              attribute.value
            ))
        );
      if (attribute.name === "role")
        return element.localName === "p" && attribute.value === "status";
      if (attribute.name === "start")
        return (
          element.localName === "ol" &&
          /^-?\d+$/.test(attribute.value) &&
          Number.isSafeInteger(Number(attribute.value))
        );
      return (
        element.localName === "div" &&
        ["data-reading-from", "data-reading-to"].includes(attribute.name) &&
        /^\d+$/.test(attribute.value) &&
        Number.isSafeInteger(Number(attribute.value))
      );
    })
  );
}
/** Audit the mounted controlled content, never the surrounding application UI. */
export function auditReadingContent(root: Element): {
  safe: boolean;
  elements: number;
} {
  const elements = [...root.querySelectorAll("*")];
  const safe = elements.every((element) => {
    if (!isControlledReadingElement(element)) return false;
    if (isOwnedReadingFoldBlock(element) && element.parentElement !== root) return false;
    if (isOwnedReadingFoldButton(element)) {
      const owner = element.parentElement;
      return !!owner && owner.parentElement === root && isOwnedReadingFoldBlock(owner) && owner.className === "reading-heading-fold" &&
        owner.children.length === 2 && owner.firstElementChild === element &&
        /^h[1-6]$/.test(owner.lastElementChild?.localName ?? "") && element.childElementCount === 0 && element.textContent === "▸";
    }
    if (element.className === "reading-heading-fold" &&
      (!element.firstElementChild || !isOwnedReadingFoldButton(element.firstElementChild))) return false;
    if (
      element.localName === "button" ||
      element.className.startsWith("reading-code")
    ) {
      const owner =
        element.className === "reading-code" ? element : element.parentElement;
      return !!owner && isOwnedReadingCode(owner) && validCodeStructure(owner);
    }
    return true;
  });
  return { safe, elements: elements.length };
}

function isCodeElement(element: {
  namespaceURI: string | null;
  localName: string;
  attributes: Iterable<{ name: string; value: string }>;
}): boolean {
  if (element.namespaceURI !== "http://www.w3.org/1999/xhtml") return false;
  const attributes = new Map(
    [...element.attributes].map(({ name, value }) => [name, value])
  );
  const kind = attributes.get("class");
  if (kind === "reading-code-toggle") {
    return isOwnedReadingCodeFoldButton(element) && element.localName === "button" &&
      attributes.size === 4 && attributes.get("type") === "button" &&
      ((attributes.get("aria-expanded") === "true" && attributes.get("aria-label") === "折叠代码") ||
        (attributes.get("aria-expanded") === "false" && attributes.get("aria-label") === "展开代码"));
  }
  if (kind === "reading-code-body" && attributes.get("hidden") === "" && isOwnedReadingCodeFoldBody(element))
    attributes.delete("hidden");
  const fixed: Record<
    string,
    { tag: string; attributes: Record<string, string> }
  > = {
    "reading-code": { tag: "div", attributes: {} },
    "reading-code-language": { tag: "span", attributes: {} },
    "reading-code-body": { tag: "pre", attributes: {} },
    "reading-code-status": {
      tag: "p",
      attributes: { role: "status", "aria-live": "polite" },
    },
    "reading-code-copy": {
      tag: "button",
      attributes: { type: "button", "aria-label": "复制代码正文" },
    },
  };
  const rule = kind && fixed[kind];
  if (!rule || element.localName !== rule.tag) return false;
  if (kind === "reading-code-copy" && attributes.get("disabled") === "")
    attributes.delete("disabled");
  return (
    attributes.size === 1 + Object.keys(rule.attributes).length &&
    Object.entries(rule.attributes).every(
      ([name, value]) => attributes.get(name) === value
    )
  );
}

function validCodeStructure(root: Element): boolean {
  const children = [...root.children];
  const folded = children.length === 5;
  if ((children.length !== 4 && !folded) || !children.every(isCodeElement)) return false;
  const expected = folded
    ? "reading-code-language reading-code-copy reading-code-toggle reading-code-body reading-code-status"
    : "reading-code-language reading-code-copy reading-code-body reading-code-status";
  if (children.map((child) => child.className).join(" ") !== expected) return false;
  if (children[0].childElementCount || children[1].childElementCount || children[children.length - 1].childElementCount) return false;
  const pre = children[folded ? 3 : 2];
  if (folded && (!isOwnedReadingCodeFoldBody(pre) || !isOwnedReadingCodeFoldButton(children[2]) ||
    children[2].childElementCount || children[2].textContent !== "›" ||
    !root.parentElement || !isOwnedReadingFoldBlock(root.parentElement))) return false;
  return (
    pre.childElementCount === 1 &&
    pre.firstElementChild?.localName === "code" &&
    pre.firstElementChild.attributes.length === 0 &&
    pre.firstElementChild.childElementCount === 0
  );
}
