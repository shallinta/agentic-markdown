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

test("BOM before nested markers does not shift continuation columns or highlight offsets", () => {
  const text = "\ufeff1. - ~~~js\n     42\n     ~~~";
  const result = project(text)!;
  expect(result.text).toBe("42");
  expect(result.body.from + result.body.lines[0]).toBe(text.indexOf("42"));
  for (const space of ["", " "]) {
    const pad = space + " ".repeat(20);
    const raw =
      "\ufeff" +
      space +
      "- ".repeat(10) +
      "~~~js\n" +
      pad +
      "42\n" +
      pad +
      "~~~";
    expect(project(raw)?.text).toBe(space ? undefined : "42");
  }
});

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

test("nested lists keep code aligned across item boundaries and ordered starts", () => {
  for (const [prefix, width] of [
    ["- - ", 4],
    ["- first\n  - next\n    ", 4],
    ["- 2. ", 5],
    ["- [a]: /root\n  1. ", 5],
    ["- [a]: /root\n\n  2. ", 5],
    ["- x\n\n  - 2. ", 7],
    ["- x\n  - y\n  - 2. ", 7],
    ["- x\n  - - 1. ", 9],
    ["1. 外层\n   - 内层\n\n       ", 5],
    ["- a\n  1. b\n  2. ", 5],
    ["- a\n  1. b\n     1. ", 8],
    ["- a\n  1. b\n\n     2. ", 8],
    ["- a\n  - b\n    - c\n        ", 6],
    ["- a\n  - b\n   ", 2],
    ["- ".repeat(10), 20],
  ] as const) {
    const pad = " ".repeat(width);
    const source = [
      prefix + "~~~js",
      pad + "/* 茶🙂",
      "",
      pad + "    x */",
      pad + "42",
      pad + "~~~",
    ].join("\n");
    const { text, body } = project(source)!;
    const root = parseReadingMarkdown(source);
    let code = root.children[root.children.length - 1];
    while (code && (code.type === "list" || code.type === "listItem"))
      code = code.children[code.children.length - 1];
    expect(code?.type === "code" && code.value).toBe(text);
    const spans = mappedSpans(body, encodeFenceSpans([text], parser)[0]!);
    expect(body.from + spans[spans.length - 3]).toBe(source.indexOf("42"));
  }
});

test("indented code cannot grant a following paragraph a language editor or highlighting", () => {
  for (const gap of ["\n", "\n\n", "\n".repeat(6)]) {
    for (const marker of ["2) ", "- 2. ", "1. 2) "]) {
      const pad = " ".repeat(marker.length);
      const raw =
        "    foo" + gap + marker + "~~~js\n" + pad + "42\n" + pad + "~~~";
      expect(JSON.stringify(parseReadingMarkdown(raw))).not.toContain(
        '"lang":"js"'
      );
      expect(project(raw)).toBeUndefined();
    }
    expect(project("    foo" + gap + "1. ~~~js\n   42\n   ~~~")?.text).toBe(
      "42"
    );
  }
});

test("only a literal one can start an ordered list within a paragraph", () => {
  for (const marker of ["2.", "001.", "01)"]) {
    const pad = " ".repeat(6 + marker.length);
    const source =
      "- a\n  1. b\n     " + marker + " ~~~js\n" + pad + "42\n" + pad + "~~~";
    expect(JSON.stringify(parseReadingMarkdown(source))).toContain(
      marker + " ~~~js"
    );
    expect(project(source)).toBeUndefined();
  }
});

test("an empty first item cannot interrupt a paragraph for a later sibling", () => {
  for (const gap of ["", "  ", "\t", " \t "]) {
    const source =
      "- a\n  1. b\n     1." + gap + "\n     2. ~~~js\n        42\n        ~~~";
    expect(JSON.stringify(parseReadingMarkdown(source))).toContain("2. ~~~js");
    expect(project(source)).toBeUndefined();
  }
});

test("a paragraph interruption reaches all markers on the first line", () => {
  const afterDefinition = "- [a]: /root\n  2. ~~~js\n     42\n     ~~~";
  expect(project(afterDefinition)).toBeUndefined();
  for (const [prefix, width] of [
    ["- 2. ", 7],
    ["1. 2. ", 8],
    ["- - 2. ", 9],
    ["- 2. one\n    3. ", 7],
  ] as const) {
    const pad = " ".repeat(width);
    const source = "- x\n  " + prefix + "~~~js\n" + pad + "42\n" + pad + "~~~";
    expect(JSON.stringify(parseReadingMarkdown(source))).not.toContain(
      '"value":"42"'
    );
    expect(project(source)).toBeUndefined();
  }
});

test("nested lists preserve wide source offsets within the prefix budget", () => {
  const pad = " ".repeat(20);
  const source =
    "   123456789.    -  ~~~js\n" +
    (pad + "\n").repeat(4094) +
    pad +
    "42\n" +
    pad +
    "~~~";
  const { text, body } = project(source)!;
  expect(text).toBe("\n".repeat(4094) + "42");
  const spans = mappedSpans(body, encodeFenceSpans([text], parser)[0]!);
  expect(spans).toBeInstanceOf(Uint32Array);
  expect(fenceColors([body], [spans]).iter().from).toBe(source.indexOf("42"));
  expect(project(source.replace("42", "420"))).toBeUndefined();
  expect(
    project(
      source.replace("-  ~~~", "-   ~~~").replaceAll("\n" + pad, "\n " + pad)
    )
  ).toBeUndefined();
});

test("quoted list columns are relative to each quote, not the document", () => {
  for (const depth of [1, 2, 3]) {
    const dense = ">".repeat(depth);
    const spaced = Array(depth).fill(">").join(" ") + " ";
    for (const [item, width] of [
      ["- ", 2],
      ["10. ", 4],
      ["1. - ", 5],
      ["- 说明\n" + dense + "   - ", 4],
      ["- 外层\n" + dense + "   1. b\n" + dense + "   2. ", 5],
    ] as const) {
      const pad = " ".repeat(width);
      for (const extra of [-1, 0, 1, 2, 3]) {
        const intro =
          extra < 0
            ? ""
            : "说明\n" + dense + "\n" + spaced + pad + " ".repeat(extra);
        const source = [
          spaced + item + intro + "~~~js",
          "  " + dense + " " + pad + "/* 茶🙂",
          dense,
          spaced + pad + "> x",
          dense + " " + pad + "    */",
          spaced + pad + "42",
          " " + dense + " " + pad + "~~~",
        ].join("\r\n");
        const { text, doc, body } = project(source)!;
        let node = parseReadingMarkdown(source).children[0];
        while (
          node.type === "blockquote" ||
          node.type === "list" ||
          node.type === "listItem"
        )
          node = node.children[node.children.length - 1];
        expect(node.type === "code" && node.value.replace(/\r\n/g, "\n")).toBe(
          text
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
  expect(project(">- ~~~js\n>   42\n>\n>   ~~~")?.text).toBe("42\n");
  expect(project("> - ~~~js\n>       ~~~\n>   42\n>   ~~~")?.text).toBe(
    "    ~~~\n42"
  );
});

test("ordered starts respect paragraphs outside newly opened quotes", () => {
  for (const lead of ["a\n> ", "> a\n>> ", "[a]: /root\n>> "]) {
    const pad = lead.slice(lead.indexOf("\n") + 1) + "   ";
    const block = "2. ~~~js\n" + pad + "42\n" + pad + "~~~";
    expect(project(lead + block)).toBeUndefined();
    expect(project(lead + block.replace("2.", "1."))?.text).toBe("42");
  }
  expect(project("> a\n>\n>> 2. ~~~js\n>>    42\n>>    ~~~")?.text).toBe("42");
});

test("quoted list body offsets widen independently of the opening line", () => {
  const dense = ">".repeat(4);
  const pad = " >    >    >    >   ";
  expect(pad.length).toBe(20);
  const source =
    dense +
    " - ~~~js\n" +
    (pad + "\n").repeat(4094) +
    pad +
    "42\n" +
    dense +
    "   ~~~";
  const { body, text } = project(source)!;
  expect(text).toBe("\n".repeat(4094) + "42");
  const row = mappedSpans(body, encodeFenceSpans([text], parser)[0]!);
  expect(row).toBeInstanceOf(Uint32Array);
  expect(body.from + row[0]).toBe(source.indexOf("42"));
  expect(project(source.replace("42", "420"))).toBeUndefined();
  expect(project(source.replace(pad + "42", " " + pad + "42"))).toBeUndefined();
});

test("skip incomplete, misaligned and ambiguous list prefixes", () => {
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
    "- first\n\n~~~js\nx\n~~~",
    "> - ~~~js\n>  x\n>   ~~~",
    "> - ~~~js\n    >   x\n>   ~~~",
    "> - ~~~js\n>   x\n    >   ~~~",
    "> - ~~~js\n>   a\n\n>   b\n>   ~~~",
    "> - ~~~js\n> \tx\n>   ~~~",
    "> - a\n>   1. b\n>      2. ~~~js\n>         42\n>         ~~~",
    "- > - ~~~js\n  >   42\n  >   ~~~",
    "- ~~~js\n  \n  ~~~",
    "- ~~~js\n  " + "x".repeat(4097) + "\n  ~~~",
  ])
    expect(project(source)).toBeUndefined();
});
