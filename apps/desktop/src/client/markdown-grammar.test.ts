import { expect, spyOn, test } from "bun:test";

import { commonmarkLanguage } from "@codemirror/lang-markdown";
import { TreeFragment, type Tree } from "@lezer/common";
import { InlineContext } from "@lezer/markdown";

import { BomAwareParser } from "./bom-aware-parser";
import { documentMarkdownParser, markdownGrammar } from "./markdown-grammar";

function nodes(tree: Tree) {
  const spans: [string, number, number][] = [];
  const cursor = tree.cursor();
  do {
    spans.push([cursor.name, cursor.from, cursor.to]);
  } while (cursor.next());
  return spans;
}

test("hard breaks preserve the original CommonMark nodes and source offsets", () => {
  const base = commonmarkLanguage.parser;
  for (const marker of [
    "",
    " ",
    "  ",
    "     ",
    "\t",
    "  \t",
    "\t  ",
    "\u00a0 ",
    "　 ",
    "\\",
    "\\\\",
    "\\\\\\",
    "\\  ",
  ]) {
    for (const raw of [
      `中文🙂${marker}\nnext`,
      `a${marker}\r\nb`,
      `a${marker}b`,
      `a${marker}`,
      `> - a${marker}\n>   b`,
      `a${marker}\nb\n===`,
      `[a${marker}\nb](url)  \na`,
      `*a${marker}\nb*  \nend`,
      `\`a${marker}\nb\`  \nend`,
      `~~~\na${marker}\nb\n~~~`,
    ]) {
      expect(nodes(markdownGrammar.parse(raw))).toEqual(nodes(base.parse(raw)));
    }
  }
});

test("a long run only creates a hard break immediately before LF", () => {
  const spaces = " ".repeat(50_000);
  const offset = 37;
  for (const suffix of ["x", "", "\t\n", "\nnext"]) {
    const elements = markdownGrammar.parseInline(spaces + suffix, offset);
    expect(
      elements.map(({ type, from, to }) => [
        markdownGrammar.nodeSet.types[type].name,
        from,
        to,
      ])
    ).toEqual(
      suffix === "\nnext"
        ? [["HardBreak", offset, offset + spaces.length + 1]]
        : []
    );
  }
});

test("a failed hard-break lookahead reads only a linear number of characters", () => {
  const input = "a" + " ".repeat(512) + "b";
  const reads = spyOn(InlineContext.prototype, "char");
  try {
    markdownGrammar.parseInline(input, 9);
    expect(reads.mock.calls.length).toBeGreaterThanOrEqual(input.length);
    expect(reads.mock.calls.length).toBeLessThan(8 * input.length);
  } finally {
    reads.mockRestore();
  }
});

test("incremental edits across a space run match a fresh parse after BOM and frontmatter", () => {
  const parser = new BomAwareParser(documentMarkdownParser);
  const prefix =
    "\uFEFF---\ntitle: test\n---\n\n" + "para\n\n".repeat(40) + "甲";
  const suffix = "\n乙\n\n" + "after\n\n".repeat(40);
  let tree = parser.parse(prefix + suffix);
  for (const marker of [" ", "  ", " ".repeat(4000), "   x", "\\", ""]) {
    const next = prefix + marker + suffix;
    const fragments = TreeFragment.applyChanges(TreeFragment.addTree(tree), [
      {
        fromA: prefix.length,
        toA: tree.length - suffix.length,
        fromB: prefix.length,
        toB: prefix.length + marker.length,
      },
    ]);
    tree = parser.parse(next, fragments);
    const spans = nodes(tree);
    expect(spans).toEqual(nodes(parser.parse(next)));
    expect(spans.filter(([name]) => name === "HardBreak")).toEqual(
      marker === "\\" || /^ {2,}$/.test(marker)
        ? [["HardBreak", prefix.length, prefix.length + marker.length + 1]]
        : []
    );
  }
});
