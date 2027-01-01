import { expect, test } from "bun:test";

import { ensureSyntaxTree } from "@codemirror/language";
import type { SyntaxNode } from "@lezer/common";
import { parser } from "@lezer/javascript";

import { parseReadingMarkdown } from "./canonical-parser";
import { fenceColors } from "./fence-colors";
import { encodeFenceSpans } from "./fence-spans";
import { listFence } from "./list-fence";
import { mappedSpans, mappedText } from "./mapped-fence";
import { createRawEditorState } from "./raw-buffer";

function project(source: string) {
  const state = createRawEditorState(source);
  const { doc } = state;
  const tree = ensureSyntaxTree(state, doc.length, 300)!;
  let node: SyntaxNode | undefined;
  tree.iterate({
    enter(n) {
      if (n.name === "FencedCode") node ??= n.node;
    },
  });
  expect(node).toBeDefined();
  const body = listFence(doc, node!);
  if (body) return { doc, body, text: mappedText(doc, body) };
}

test("top-level list continuations match reading code, including partially indented blank lines", () => {
  for (const marker of ["-", "+", "*", "1)", "10.", "123456789."]) {
    const pad = " ".repeat(marker.length + 1);
    for (const blank of ["", " ", pad, pad + "  "]) {
      const source = [
        marker + " ~~~js 示例",
        pad + "/* 中文🙂",
        blank,
        pad + "  x */",
        pad + "42",
        pad + "~~~",
      ].join("\r\n");
      const { doc, body, text } = project(source)!;
      const list = parseReadingMarkdown(source).children[0];
      const code = list.type === "list" && list.children[0].children[0];
      expect(
        code && code.type === "code" && code.value.replace(/\r\n/g, "\n")
      ).toBe(text);
      expect(body.units).toBe(text.length);
      const row = mappedSpans(body, encodeFenceSpans([text], parser)[0]!);
      const parts = [];
      for (let j = 0; j < row.length; j += 3)
        parts.push(doc.sliceString(body.from + row[j], body.from + row[j + 1]));
      expect(parts).toEqual([
        "/* 中文🙂",
        ...(blank.length > pad.length ? ["  "] : []),
        "  x */",
        "42",
      ]);
    }
  }
});

test("blank rows preserve leading, consecutive and trailing newlines, including at the size limit", () => {
  for (const rows of [
    ["", "  x", ""],
    ["  a", "", "", "  b"],
    ["  ", "", "  a", "  "],
    ["  a", "", ""],
  ]) {
    expect(project(["- ~~~js", ...rows, "  ~~~"].join("\n"))?.text).toBe(
      rows.map((s) => s.trim()).join("\n")
    );
  }
  const pad = " ".repeat(11);
  const source =
    "123456789. ~~~js\n" +
    (pad + "\n").repeat(4094) +
    pad +
    "42\n" +
    pad +
    "~~~";
  const { body, text } = project(source)!;
  expect(text).toBe("\n".repeat(4094) + "42");
  expect(mappedSpans(body, new Uint16Array([4094, 4096, 1]))).toEqual(
    new Uint16Array([4094 * 12 + 11, 4094 * 12 + 13, 1])
  );
  expect(project(source.replace("42", "420"))).toBeUndefined();
});

test("later fences use the item marker width without trimming the code's own indentation", () => {
  for (const marker of ["-", "1.", "10)", "123456789."]) {
    const pad = " ".repeat(marker.length + 1);
    for (const intro of [
      "说明",
      "[ ] 任务",
      "🙂\n",
      "说明\n\n" + pad + "第二段\n",
    ]) {
      const source = [
        marker + " " + intro,
        pad + "~~~js",
        pad + "  /* 茶🙂",
        "",
        pad + "  结束 */",
        pad + "42",
        pad + "~~~",
      ].join("\n");
      const { text } = project(source)!;
      const list = parseReadingMarkdown(source).children[0];
      const children = list.type === "list" && list.children[0].children;
      const code = children && children[children.length - 1];
      expect(code && code.type === "code" && code.value).toBe(text);
      expect(text).toBe("  /* 茶🙂\n\n  结束 */\n42");
    }
  }
});

test("list padding matches canonical code on marker lines and after descriptions", () => {
  for (const marker of ["-", "10)", "123456789."]) {
    for (let left = 0; left <= 3; left++) {
      for (let gap = 1; gap <= 4; gap++) {
        const prefix = " ".repeat(left) + marker + " ".repeat(gap);
        const pad = " ".repeat(prefix.length);
        for (const intro of ["", "说明\n\n" + pad]) {
          const source = [
            prefix + intro + "~~~js",
            pad + "/* 茶🙂",
            "",
            pad + "  x */",
            pad + "42",
            pad + "~~~",
          ].join("\n");
          const { text } = project(source)!;
          const list = parseReadingMarkdown(source).children[0];
          const parts = list.type === "list" && list.children[0].children;
          const code = parts && parts[parts.length - 1];
          expect(code && code.type === "code" && code.value).toBe(text);
          expect(text).toBe("/* 茶🙂\n\n  x */\n42");
        }
      }
    }
  }
});

test("wide source offsets survive both mapping and painting without widening worker offsets", () => {
  const prefix = "   123456789.    ";
  const pad = " ".repeat(prefix.length);
  for (const [count, trim, end] of [
    [3640, 4, 65535],
    [3640, 3, 65536],
    [4094, 0, 73711],
  ]) {
    const source =
      prefix +
      "~~~js\n" +
      (pad + "\n").repeat(count).slice(trim) +
      pad +
      "42\n" +
      pad +
      "~~~";
    const { body, text } = project(source)!;
    expect(text).toBe("\n".repeat(count) + "42");
    expect(body.to - body.from).toBe(end);
    const wire = encodeFenceSpans([text], parser)[0]!;
    expect(wire).toBeInstanceOf(Uint16Array);
    const row = mappedSpans(body, wire);
    const size = end > 65535 ? 4 : 2;
    expect(body.lines.BYTES_PER_ELEMENT).toBe(size);
    expect(row.BYTES_PER_ELEMENT).toBe(size);
    const marks = fenceColors([body], [row]);
    expect(marks.size).toBe(1);
    const token = marks.iter();
    expect(token.from).toBe(source.indexOf("42"));
    expect(token.to).toBe(body.from + end);
    if (count === 4094)
      expect(project(source.replace("42", "420"))).toBeUndefined();
  }
});

test("opener strips only available spaces, regardless of closer indentation", () => {
  for (const marker of ["-", "  10. ", "   123456789.   "]) {
    const pad = " ".repeat(marker.length + 1);
    for (let open = 0; open <= 3; open++) {
      for (let close = 0; close <= 3; close++) {
        const source = [
          marker + " 说明",
          "",
          pad + " ".repeat(open) + "~~~js",
          pad + "/* 茶🙂",
          pad + " ",
          "",
          pad + "  中间",
          pad + "    */",
          pad + "   42",
          pad + " ".repeat(close) + "~~~",
        ].join("\r\n");
        const { doc, body, text } = project(source)!;
        const list = parseReadingMarkdown(source).children[0];
        const code = list.type === "list" && list.children[0].children[1];
        expect(
          code && code.type === "code" && code.value.replace(/\r\n/g, "\n")
        ).toBe(text);
        expect(body.units).toBe(text.length);
        const spans = mappedSpans(body, encodeFenceSpans([text], parser)[0]!);
        const marks = [];
        for (let i = 0; i < spans.length; i += 3)
          marks.push(
            doc.sliceString(body.from + spans[i], body.from + spans[i + 1])
          );
        expect(marks).toEqual([
          "/* 茶🙂",
          ...(open ? [] : [" "]),
          " ".repeat(Math.max(0, 2 - open)) + "中间",
          " ".repeat(4 - open) + "*/",
          "42",
        ]);
      }
    }
  }
  expect(project("- ~~~js\n  x\n   ~~~")?.text).toBe("x");
  expect(project("-  ~~~js\n   x\n      ~~~")?.text).toBe("x");
  expect(project("- 说明\n\n    ~~~js\n    \tx\n  ~~~")?.text).toBe("\tx");
});

test("a wide indented list fence keeps the last token at the source position", () => {
  const pad = " ".repeat(20);
  const source =
    "   123456789.    说明\n\n" +
    pad +
    "~~~js\n" +
    (pad + "\n").repeat(4094) +
    pad +
    "42\n" +
    pad +
    "~~~";
  const { body, text } = project(source)!;
  expect(text).toBe("\n".repeat(4094) + "42");
  const spans = mappedSpans(body, encodeFenceSpans([text], parser)[0]!);
  const token = fenceColors([body], [spans]).iter();
  expect(token.from).toBe(source.indexOf("42"));
  expect(token.to).toBe(source.indexOf("42") + 2);
  expect(project(source.replace("42", "420"))).toBeUndefined();
});

test("skip incomplete, nested, misaligned and ambiguous list prefixes", () => {
  for (const source of [
    "- ~~~js\n  x",
    "- ~~~js\n  x\n  ~~",
    "- ~~~js\n  x\n      ~~~",
    "- ~~~js\n x\n  ~~~",
    "- ~~~js\n\tx\n  ~~~",
    "- first\n\n      ~~~js\n      x\n  ~~~",
    "- first\n\n    ~~~js\n  \tx\n    ~~~",
    "- first\n\n    ~~~js\n   \tx\n    ~~~",
    "- first\n\n\t~~~js\n\tx\n\t~~~",
    " - first\n\n    ~~~js\n    x\n   \t~~~",
    "-\tfirst\n\n    ~~~js\n    x\n    ~~~",
    "-     first\n\n  ~~~js\n  x\n  ~~~",
    "- first\n  - next\n    ~~~js\n    x\n    ~~~",
    "- first\n\n~~~js\nx\n~~~",
    "- - ~~~js\n    x\n    ~~~",
    "> - ~~~js\n>   x\n>   ~~~",
    "- ~~~js\n  \n  ~~~",
    "- ~~~js\n  " + "x".repeat(4097) + "\n  ~~~",
  ])
    expect(project(source)).toBeUndefined();
});
