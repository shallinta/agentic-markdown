import { expect, test } from "bun:test";

import { ensureSyntaxTree } from "@codemirror/language";
import { renderToStaticMarkup } from "react-dom/server";

import { parseReadingMarkdown } from "../client/canonical-parser";
import { headingStructureSteps } from "../client/heading-structure";
import { createRawEditorState, rawText } from "../client/raw-buffer";
import { readerFenceText } from "../client/reader-fences";
import { displayFenceText } from "../client/reading-code-ownership";
import { createReadingHeadingFolds } from "../client/reading-heading-folds";
import type { ReadingHeadingProjection } from "../client/reading-heading-structure";
import { createReadingSearchRegistry } from "../client/reading-search-registry";

import { commonmarkContent } from "./commonmark-content";

function quote(source: string, depth = 1, index = 0) {
  let nodes = parseReadingMarkdown(source).children;
  for (let i = 0; i < depth; i++) {
    const parent = nodes[0];
    if (parent.type !== "blockquote") throw Error("Expected blockquote");
    nodes = parent.children;
  }
  const node = nodes[index];
  if (node.type !== "code") throw Error("Expected code");
  return node;
}

function renderQuote(source: string) {
  const tree = parseReadingMarkdown(source);
  const projection: ReadingHeadingProjection = { blocks: [], sections: [] };
  const registry = createReadingSearchRegistry();
  const folds = createReadingHeadingFolds(projection, registry);
  return renderToStaticMarkup(commonmarkContent(tree, source, undefined, undefined,
    registry, undefined, projection, folds));
}

test("reader separates quote prefixes from literal code in adjacent fences", () => {
  const source = "\uFEFF> >   ~~~JS 备注\n>>> 中文🙂\n>>    b\n> > ~~~~\n>>\n>> ~~~xml\n>> <b/>\n>> ~~~";
  const first = quote(source, 2);
  expect(readerFenceText(first, source, 2)).toEqual({ value: "> 中文🙂\n b", language: "javascript" });
  expect(readerFenceText(quote(source, 2, 1), source, 2)).toEqual({value:"<b/>", language:"xml"});
  expect(readerFenceText(first, source, 1)).toBeUndefined();
  expect(readerFenceText(first, source.replace(">>>", "  >"), 2)).toBeUndefined();
  expect(readerFenceText(first, source.replace("中文", "不同"), 2)).toBeUndefined();
  expect(readerFenceText(first, source.replace("~~~~", "~~~x"), 2)).toBeUndefined();
});

test("quoted reader preserves real CRLF and separates colliding empty rows", () => {
  for (const [source, value] of [
    ["> ~~~js\r> x\r>\n> y\n> ~~~","x\n\ny"],
    ["> ~~~js\r> \n> \r> ~~~","\n"],
    ["> ~~~js\r\n> x\r\n> y\r\n> ~~~","x\r\ny"],
    ["> ~~~js\r>\n> 甲🙂\r>\r>\n> z\r>\n> ~~~","\n甲🙂\n\n\nz\r"],
    ["> ~~~js\r> a\r> b\r> ~~~","a\rb"],
    ["> ~~~js\n> ~~~extra\n> ~~~","~~~extra"],
  ]) {
    const node = quote(source);
    const original = node.value;
    expect(readerFenceText(node, source, 1)?.value).toBe(value);
    expect(node.value).toBe(original);
    expect(renderQuote(source)).toContain("<code>" + displayFenceText(value) + "</code>");
  }
  expect(renderQuote("> > ~~~\r>> 甲\r>>\n>> 乙\n>> ~~~")).toContain("<code>甲\n\n乙</code>");
  expect(renderQuote("> - ~~~js\r>   x\r>\n>   y\n>   ~~~")).toContain("<code>x\n\ny</code>");
  expect(renderQuote("> - ~~~js\r\n>   x\r\n>   y\r\n>   ~~~")).toContain("<code>x\r\ny</code>");
});

test("a quote-only document restores blank lines without a heading or fold controller", () => {
  const source = "> ~~~js\r> // 甲🙂\r>\n> const quoteEnd = 42;\n> ~~~\n";
  const html = renderToStaticMarkup(commonmarkContent(
    parseReadingMarkdown(source), source, undefined, () => true, createReadingSearchRegistry()
  ));
  expect(html).toContain("<code>// 甲🙂\n\nconst quoteEnd = 42;</code>");
  expect(html).not.toContain("折叠代码");
});

test("quoted color input requires an explicit close, raw alias and bounded rows", () => {
  for (const source of [
    "> ~~~j&#115;\n> x\n> ~~~",
    "> ~~~js\n> x",
    "> ~~~js\n> x\n> ~~~extra",
    "> ~~~~js\n> x\n> ~~~",
    "> ~~~js\n> x\n>     ~~~",
    "> ~~~js\n>\tx\n> ~~~",
    "> ~~~js\n> " + "x".repeat(4097) + "\n> ~~~",
  ]) expect(readerFenceText(quote(source), source, 1)).toBeUndefined();
  const limit = "> ~~~js\n> " + "x".repeat(4096) + "\n> ~~~";
  expect(readerFenceText(quote(limit), limit, 1)?.value.length).toBe(4096);
  for (const depth of [20,21]) {
    const prefix = ">".repeat(depth);
    const source = prefix + "~~~js\n" + prefix + "42\n" + prefix + "~~~";
    expect(readerFenceText(quote(source,depth),source,depth)?.value).toBe(depth===20?"42":undefined);
  }
});

function verify(source: string, expected: number, display?: string) {
  const tree = parseReadingMarkdown(source);
  const original = tree.children.find((node) => node.type === "code")!.value;
  const projection: ReadingHeadingProjection = { blocks: [], sections: [] };
  const registry = createReadingSearchRegistry();
  const folds = createReadingHeadingFolds(projection, registry);
  const html = renderToStaticMarkup(
    commonmarkContent(
      tree,
      source,
      undefined,
      undefined,
      registry,
      undefined,
      projection,
      folds
    )
  );
  expect(html).toContain(` · ${expected} 行</span>`);
  const code = tree.children.find((node) => node.type === "code")!;
  expect(code.value).toBe(original);
  expect(html).toContain(`<code>${display ?? code.value.replace(/\r(?!\n)/g, "\n")}</code>`);

  const state = createRawEditorState(source);
  expect(ensureSyntaxTree(state, state.doc.length, 1000)).not.toBeNull();
  const steps = headingStructureSteps(state);
  let result = steps.next();
  while (!result.done) result = steps.next();
  expect(result.value.code.map((block) => block.lineCount)).toEqual(
    expected ? [expected] : []
  );
  expect(state.field(rawText)).toBe(source);
}

test("reader and editor count source rows even when stripping fences loses an empty row", () => {
  for (const eol of ["\n", "\r\n", "\r"]) {
    for (const marker of ["```", "~~~~"]) {
      const open = marker + "js";
      for (const rows of [[], [""], ["", ""], ["", "中文📄", ""]]) {
        const closed = [open, ...rows, marker].join(eol);
        verify(closed, rows.length);
        verify("\uFEFF" + closed + eol + "after", rows.length);
        verify([open, ...rows, ""].join(eol), rows.length);
      }
    }
  }
});

test("reading keeps indented empty rows at both edges and inside a fence", () => {
  verify("  ~~~\n  \n  ", 2, "\n");
  verify("  ~~~\r  a\r  \n  b\n~~~", 3, "a\n\nb");
  verify("\uFEFF  ~~~\r  \n  甲\r  \n  ~~~", 3, "\n甲\n");
  verify("  ~~~\n  a\r  \n  ", 3, "a\n\n");
  verify("  ~~~\n  a\n  ", 2, "a\n");
});

test("a final row without EOL only closes a matching fence", () => {
  for (const [source, count] of [
    ["~~~", 0],
    ["~~~~\n~~~", 1],
    ["~~~\n```", 1],
    ["~~~\n    ~~~", 1],
    ["~~~\n~~~x", 1],
    ["~~~\n甲📄\t~~~", 1],
    ["~~~\n\n   ~~~~\t ", 1],
    ["before\n\n~~~\na\r\nb\rc\n\n~~~", 4],
    ["~~~\n" + "x".repeat(4000) + "\n~~~", 1],
  ] as const)
    verify(source, count);
});
