import { expect, test } from "bun:test";

import { ensureSyntaxTree } from "@codemirror/language";
import type { SyntaxNode } from "@lezer/common";
import { parser } from "@lezer/javascript";

import { parseReadingMarkdown } from "./canonical-parser";
import { encodeFenceSpans } from "./fence-spans";
import { mappedSpans, mappedText } from "./mapped-fence";
import { quotedFence } from "./quoted-fence";
import { createRawEditorState } from "./raw-buffer";

function project(source: string) {
  const state = createRawEditorState(source);
  const { doc } = state;
  const tree = ensureSyntaxTree(state, doc.length, 200)!;
  let fence: SyntaxNode | undefined;
  tree.iterate({
    enter(n) {
      if (n.name === "FencedCode") fence = n.node;
    },
  });
  expect(fence).toBeDefined();
  const body = quotedFence(doc, fence!);
  if (!body) return;
  return { body, text: mappedText(doc, body), doc };
}

test("explicit single quotes preserve the canonical code, empty lines and literal > in LF coordinates", () => {
  for (const prefix of ["> ", ">"]) {
    for (const lines of [
      ["/* 中文🙂", "", "> x */", "let x = 42;"],
      ["", "a", ""],
      ["x", ""],
      ["", ""],
      ["x", "y", "z"],
    ]) {
      const source = ["~~~js 示例", ...lines, "~~~"]
        .map((line) => prefix + line)
        .join("\r\n");
      const { text, body } = project(source)!;
      const node = parseReadingMarkdown(source).children[0];
      const code = node.type === "blockquote" && node.children[0];
      expect(
        code && code.type === "code" && code.value.replace(/\r\n/g, "\n")
      ).toBe(text);
      expect(text).toBe(lines.join("\n"));
      expect(body.units).toBe(text.length);
    }
  }
});

test("split mapped multiline tokens never touch the prefix or newline, even after large offsets", () => {
  const source =
    "p".repeat(66000) + "\n\n> ~~~js\n> /* 中文🙂\n>\n> > x */\n> 42\n> ~~~";
  const { doc, body, text } = project(source)!;
  const row = mappedSpans(body, encodeFenceSpans([text], parser)[0]!);
  const pieces = [];
  for (let j = 0; j < row.length; j += 3)
    pieces.push(doc.sliceString(body.from + row[j], body.from + row[j + 1]));
  expect(pieces).toEqual(["/* 中文🙂", "> x */", "42"]);
});

test("quote columns and closing indentation are independent of code indentation", () => {
  for (let left = 0; left <= 3; left++) {
    for (let open = 0; open <= 4; open++) {
      for (let close = 0; close <= 4; close++) {
        const source = [
          " ".repeat(left) + ">" + " ".repeat(open) + "~~~js",
          "  >/* 茶🙂",
          ">",
          " >   ",
          "   >     > x */",
          "> 42",
          " ".repeat(3 - left) + ">" + " ".repeat(close) + "~~~",
        ].join("\r\n");
        const { doc, body, text } = project(source)!;
        const node = parseReadingMarkdown(source).children[0];
        const code = node.type === "blockquote" && node.children[0];
        expect(
          code && code.type === "code" && code.value.replace(/\r\n/g, "\n")
        ).toBe(text);
        expect(body.units).toBe(text.length);
        const row = mappedSpans(body, encodeFenceSpans([text], parser)[0]!);
        const pieces = [];
        for (let j = 0; j < row.length; j += 3)
          pieces.push(
            doc.sliceString(body.from + row[j], body.from + row[j + 1])
          );
        expect(pieces).toEqual(text.split("\n").filter(Boolean));
      }
    }
  }
});

test("wide quote prefixes keep the last source token and enforce the decoded size limit", () => {
  const pad = "   >    ";
  const source =
    pad + "~~~js\n" + (pad + "\n").repeat(4094) + pad + "42\n" + pad + "~~~";
  const { body, text } = project(source)!;
  expect(text).toBe("\n".repeat(4094) + "42");
  const row = mappedSpans(body, encodeFenceSpans([text], parser)[0]!);
  expect(body.from + row[0]).toBe(source.indexOf("42"));
  expect(body.from + row[1]).toBe(source.indexOf("42") + 2);
  expect(project(source.replace("42", "420"))).toBeUndefined();
});

test("indented closing lookalikes and tabs beyond the prefix belong to the code", () => {
  expect(project(">   ~~~js\n>     ~~~\n>   \tx\n>    ~~~")?.text).toBe(
    "  ~~~\n\tx"
  );
  expect(project(">    ~~~js\n>  x\n >  \n  >~~~")?.text).toBe("x\n");
});

test("nested marks match reading while quoted code retains literal greater-than signs", () => {
  for (const depth of [2, 3, 4]) {
    const dense = ">".repeat(depth);
    for (let gap = 0; gap <= 4; gap++) {
      const spaced = ">" + (" ".repeat(gap) + ">").repeat(depth - 1);
      for (let indent = 0; indent <= 3; indent++) {
        const source = [
          spaced + " ".repeat(indent + 1) + "~~~js",
          dense + "/* 茶🙂",
          "   " + dense,
          dense + "> x",
          spaced + "    */",
          dense + " 42",
          spaced + "~~~",
        ].join("\r\n");
        const { doc, body, text } = project(source)!;
        let node = parseReadingMarkdown(source).children[0];
        for (let i = 0; i < depth; i++) {
          if (node.type !== "blockquote") throw Error("Expected quote");
          node = node.children[0];
        }
        expect(node.type === "code" && node.value.replace(/\r\n/g, "\n")).toBe(
          text
        );
        expect(text).toBe(
          "/* 茶🙂\n\n> x\n" + " ".repeat(3 - indent) + "*/\n42"
        );
        const row = mappedSpans(body, encodeFenceSpans([text], parser)[0]!);
        const parts = [];
        for (let i = 0; i < row.length; i += 3)
          parts.push(
            doc.sliceString(body.from + row[i], body.from + row[i + 1])
          );
        expect(parts).toEqual(text.split("\n").filter(Boolean));
      }
    }
  }
  expect(project("> > ~~~js\n>> 42\n> >     ~~~\n>>~~~")?.text).toBe(
    "42\n    ~~~"
  );
});

test("nested quote source offsets widen locally and the prefix scan stays bounded", () => {
  const pad = "   >    >    >    ";
  const source =
    pad + "~~~js\n" + (pad + "\n").repeat(4094) + pad + "42\n" + pad + "~~~";
  const { body, text } = project(source)!;
  expect(text).toBe("\n".repeat(4094) + "42");
  const row = mappedSpans(body, encodeFenceSpans([text], parser)[0]!);
  expect(row).toBeInstanceOf(Uint32Array);
  expect(body.from + row[0]).toBe(source.indexOf("42"));
  expect(body.from + row[1]).toBe(source.indexOf("42") + 2);
  expect(project(source.replace("42", "420"))).toBeUndefined();
  for (const depth of [19, 20, 21]) {
    const marks = ">".repeat(depth);
    for (const gap of ["", " "]) {
      const sample = marks + "~~~js\n" + marks + gap + "42\n" + marks + "~~~";
      expect(project(sample)?.text).toBe(
        depth + gap.length <= 20 ? "42" : undefined
      );
    }
  }
});

test("quotes inside lists keep only code and literal > after each list prefix", () => {
  for (const [opening, width] of [
    ["- ", 2],
    ["- 外层\n  ", 2],
    ["- 说明\n\n     ", 2],
    ["1. - ", 5],
    ["10. 说明\n    - 子项\n      ", 6],
    ["- a\n  1. b\n  2. ", 5],
    ["  -    ", 7],
  ] as const) {
    const pad = " ".repeat(width);
    for (const depth of [1, 2, 3]) {
      const marks = ">".repeat(depth);
      const spaced = Array(depth).fill(">").join(" ");
      for (const indent of [0, 2, 4]) {
        const source = [
          opening + spaced + " ".repeat(indent) + "~~~js",
          pad + marks + "/* 茶🙂",
          pad + "   " + marks,
          pad + marks + "> x",
          pad + spaced + "    */",
          pad + marks + " 42",
          pad + " " + spaced + "~~~",
        ].join("\r\n");
        const { doc, body, text } = project(source)!;
        const root = parseReadingMarkdown(source);
        let node = root.children[root.children.length - 1];
        while (
          node.type === "list" ||
          node.type === "listItem" ||
          node.type === "blockquote"
        )
          node = node.children[node.children.length - 1];
        expect(node.type === "code" && node.value.replace(/\r\n/g, "\n")).toBe(
          text
        );
        const spans = mappedSpans(body, encodeFenceSpans([text], parser)[0]!);
        const parts = [];
        for (let i = 0; i < spans.length; i += 3)
          parts.push(
            doc.sliceString(body.from + spans[i], body.from + spans[i + 1])
          );
        expect(parts).toEqual(text.split("\n").filter(Boolean));
      }
    }
  }
});

test("list and quote markers share one prefix budget even across long blocks", () => {
  const marks = ">".repeat(18);
  const pad = "  " + marks;
  const source =
    "- " +
    marks +
    "~~~js\n" +
    (pad + "\n").repeat(4094) +
    pad +
    "42\n" +
    pad +
    "~~~";
  const { body, text } = project(source)!;
  expect(text).toBe("\n".repeat(4094) + "42");
  const row = mappedSpans(body, encodeFenceSpans([text], parser)[0]!);
  expect(row).toBeInstanceOf(Uint32Array);
  expect(body.from + row[0]).toBe(source.indexOf("42"));
  expect(project(source.replace("42", "420"))).toBeUndefined();
  expect(project(source.replace("42", " 42"))).toBeUndefined();
  expect(project(source.replaceAll(marks, marks + ">"))).toBeUndefined();
});

test("only complete supported fences within the decoded limit are mapped", () => {
  for (const sample of [
    "> ~~~js\n> x",
    "> ~~~js\n> x\n> ~~",
    "> ~~~js\n> ~~~",
    "> ~~~js\n> \n> ~~~",
    "> ~~~js\n>\tx\n> ~~~",
    ">   ~~~js\n>  \tx\n>   ~~~",
    "> ~~~js\n > x\n>     ~~~",
    "> ~~~js\n > x\n>\t~~~",
    "> > ~~~js\n>     > x\n> > ~~~",
    "> > ~~~js\n> > x\n>     > ~~~",
    "> > ~~~js\n> x\n> > ~~~",
    "> > ~~~js\n> > x\n> ~~~",
    "> > ~~~js\n>\t> x\n> > ~~~",
    "- > ~~~js\n > x\n  > ~~~",
    "- > ~~~js\n      > x\n  > ~~~",
    "- > ~~~js\n  > x\n      > ~~~",
    "- > ~~~js\n  > x\n\n  > y\n  > ~~~",
    "- > ~~~js\n  >\tx\n  > ~~~",
    "- > ~~~js\n\t> x\n  > ~~~",
    "- a\n  1. b\n     2. > ~~~js\n        > 42\n        > ~~~",
    "> - > ~~~js\n>   > x\n>   > ~~~",
    "> - ~~~js\n>   x\n>   ~~~",
    "- ~~~js\n  x\n  ~~~",
    "10. ~~~js\n    x\n    ~~~",
    "> ~~~js\n> " + "x".repeat(4097) + "\n> ~~~",
  ])
    expect(project(sample)).toBeUndefined();
  expect(
    project("> ~~~js\n> " + "x".repeat(4096) + "\n> ~~~")?.text.length
  ).toBe(4096);
});
