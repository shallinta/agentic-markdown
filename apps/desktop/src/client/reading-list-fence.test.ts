import { expect, test } from "bun:test";

import type { ListItem } from "mdast";
import { renderToStaticMarkup } from "react-dom/server";

import { commonmarkContent } from "../security/commonmark-content";

import { parseReadingMarkdown } from "./canonical-parser";
import { readerFenceText } from "./reader-fences";
import {
  listInQuote,
  readingListPrefix,
  type ReadingListPrefix,
} from "./reading-fence-lines";

function first(source: string) {
  const tree = parseReadingMarkdown(source);
  let list = tree.children[0];
  let depth = 0;
  while (list.type === "blockquote") {
    depth++;
    list = list.children[0];
  }
  let parent: ReadingListPrefix | undefined = listInQuote(depth);
  if (!parent) return;
  while (list.type === "list") {
    const item: ListItem = list.children[0];
    parent = readingListPrefix(source, item.position?.start.offset, parent);
    if (!parent) return;
    const child = item.children.find(
      (n) => n.type === "code" || n.type === "list"
    );
    if (!child) return;
    list = child;
  }
  if (list.type !== "code" || !parent.width) return;
  return readerFenceText(list, source, parent);
}

function render(source: string) {
  const tree = parseReadingMarkdown(source);
  const original = JSON.stringify(tree);
  const html = renderToStaticMarkup(commonmarkContent(tree, source));
  expect(JSON.stringify(tree)).toBe(original);
  return html;
}

test("reader restores list blank rows without consuming code indentation", () => {
  for (const [source, value] of [
    [
      "- ~~~js\r  // 中文🙂\r  \n    const n = 42;\n  ~~~",
      "// 中文🙂\n\n  const n = 42;",
    ],
    ["2.   ~~~js\r\n      42\r\n\r\n     3\r\n     ~~~", " 42\r\n\r\n3"],
    ["\uFEFF  - ~~~js\r    \n    a\r    \n    ~~~", "\na\r"],
    ["- 项\n\n    ~~~js\n  a\n \n     b\n   ~~~", "a\n\n b"],
    ["-\n  ~~~js\r  1\r  2\r  ~~~", "1\r2"],
    ["- [x] task\n  ~~~js\n  1\n  ~~~", "1"],
    ["3. - ~~~js\n     1\n       2\n     ~~~", "1\n  2"],
    ["+ item\n   1) ~~~js\n      1\n         ~~~~", "1"],
    ["- ~~~js\n  1\n     \n  2\n  ~~~", "1\n   \n2"],
  ]) {
    expect(first(source)).toEqual({ value, language: "javascript" });
    expect(render(source)).toContain(
      "<code>" + value.replace(/\r(?!\n)/g, "\n") + "</code>"
    );
  }
});

test("list siblings and consecutive fences do not share padding", () => {
  const html = render(
    "- ~~~js\r  a\r  b\r  ~~~\n    ~~~js\r     c\r    d\r  ~~~\n-   ~~~js\r    e\r    \n    f\n    ~~~"
  );
  expect(html).toContain("<code>a\nb</code>");
  expect(html).toContain("<code> c\nd</code>");
  expect(html).toContain("<code>e\n\nf</code>");
  expect(html).not.toContain("折叠代码");
});

test("list candidates reject ambiguous indentation, entity aliases and incomplete fences", () => {
  for (const source of [
    "- ~~~js\n  x\n ~~~",
    "- ~~~js\n  x\n  ~~~x",
    "- ~~~js\n  x",
    "- ~~~js\n  x\n      ~~~",
    "- ~~~j&#115;\n  x\n  ~~~",
    "- [x] ~~~js\n  42\n  ~~~",
    "- ~~~js\n\tx\n  ~~~",
    "-\t~~~js\n    x\n    ~~~",
    "- ~~~js\n  " + "x".repeat(4097) + "\n  ~~~",
  ])
    expect(first(source)).toBeUndefined();
  for (const count of [10, 11]) {
    const pad = "  ".repeat(count);
    const source = "- ".repeat(count) + "~~~js\n" + pad + "42\n" + pad + "~~~";
    expect(first(source)?.value).toBe(count === 10 ? "42" : undefined);
  }
});

test("list quotes retain indentation, embedded markers and separate blank rows", () => {
  expect(render("- > ~~~js\r  > a\r  >\n  > b\n  > ~~~")).toContain(
    "<code>a\n\nb</code>"
  );
  for (const [source, expected] of [
    ["\uFEFF3. - >> ~~~js\r     >> > a\r     >>  2\r     >> ~~~", "&gt; a\n 2"],
    ["- note\n\n  >   ~~~js\r  >  1\r  >    2\r  > ~~~", "1\n 2"],
    ["- [x] task\n  > ~~~js\r  > a\r  >\n  > b\n  > ~~~", "a\n\nb"],
    ["- > ~~~js\r  > 1\r  > 2\r  > ~~~", "1\n2"],
  ])
    expect(render(source)).toContain("<code>" + expected + "</code>");
});

test("invalid or alternating list quotes retain the original rendering", () => {
  for (const ending of [" ~~~", "  ~~~", " > ~~~", "  > ~~~x", "  >     ~~~"]) {
    expect(render("- > ~~~js\r  > a\r  >\n  > b\n" + ending)).toContain(
      "<code>a\r\nb"
    );
  }
  expect(render("- > - ~~~js\r  >   a\r  >\n  >   b\n  >   ~~~")).toContain(
    "<code>a\r\nb</code>"
  );
  expect(render("> - > ~~~js\r>   > a\r>   >\n>   > b\n>   > ~~~")).toContain(
    "<code>a\r\nb</code>"
  );
});

test("quoted lists measure padding after the quote on each row", () => {
  for (const [source, value] of [
    ["> - ~~~js\r>   a\r>\n>     b\n>   ~~~", "a\n\n  b"],
    [
      "\uFEFF>> 3. - ~~~js\r> >      > a\r >>       2\r  > >      ~~~",
      "> a\r 2",
    ],
    [">- ~~~js\r\n  >   1\r\n>\r\n >    2\r\n>   ~~~", "1\r\n\r\n 2"],
    ["> - note\n>\n>     ~~~js\r>   1\r>      2\r>   ~~~", "1\r 2"],
    [
      "> - [x] task\n>   ~~~js\r>   // 中文🙂\r>\n>   1\n>   ~~~",
      "// 中文🙂\n\n1",
    ],
    ["> 1. item\n  >    - ~~~js\r>      a\r>      b\r>      ~~~", "a\rb"],
  ]) {
    expect(first(source)).toEqual({ value, language: "javascript" });
    expect(render(source)).toContain(
      "<code>" +
        value.replace(/\r(?!\n)/g, "\n").replaceAll(">", "&gt;") +
        "</code>"
    );
  }
});

test("quoted lists reject missing prefixes, partial tabs and overlong rows", () => {
  for (const source of [
    "> - ~~~js\n>   a\n> ~~~",
    "> - ~~~js\n>   a\n  ~~~",
    "> - ~~~js\n>  a\n>   ~~~",
    "> - ~~~js\n>\ta\n>   ~~~",
    "> - ~~~js\n>   a\n>   ~~~x",
    "> - ~~~j&#115;\n>   a\n>   ~~~",
    "> - ~~~js\n>   " + "x".repeat(4097) + "\n>   ~~~",
  ])
    expect(first(source)).toBeUndefined();
  for (const depth of [17, 18]) {
    const q = ">".repeat(depth) + " ";
    expect(first(q + "- ~~~js\n" + q + "  1\n" + q + "  ~~~")?.value).toBe(
      depth === 17 ? "1" : undefined
    );
  }
});
