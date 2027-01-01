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

test("only complete supported fences within the decoded limit are mapped", () => {
  for (const sample of [
    "> ~~~js\n> x",
    "> ~~~js\n> x\n> ~~",
    "> ~~~js\n> ~~~",
    "> ~~~js\n> \n> ~~~",
    "> ~~~js\n>\tx\n> ~~~",
    ">   ~~~js\n>   x\n>   ~~~",
    "> ~~~js\n > x\n> ~~~",
    "> > ~~~js\n> > x\n> > ~~~",
    "- ~~~js\n  x\n  ~~~",
    "10. ~~~js\n    x\n    ~~~",
    "> ~~~js\n> " + "x".repeat(4097) + "\n> ~~~",
  ])
    expect(project(sample)).toBeUndefined();
  expect(
    project("> ~~~js\n> " + "x".repeat(4096) + "\n> ~~~")?.text.length
  ).toBe(4096);
});
