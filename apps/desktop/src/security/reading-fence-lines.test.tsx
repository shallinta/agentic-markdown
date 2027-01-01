import { expect, test } from "bun:test";

import { ensureSyntaxTree } from "@codemirror/language";
import { renderToStaticMarkup } from "react-dom/server";

import { parseReadingMarkdown } from "../client/canonical-parser";
import { headingStructureSteps } from "../client/heading-structure";
import { createRawEditorState, rawText } from "../client/raw-buffer";
import { createReadingHeadingFolds } from "../client/reading-heading-folds";
import type { ReadingHeadingProjection } from "../client/reading-heading-structure";
import { createReadingSearchRegistry } from "../client/reading-search-registry";

import { commonmarkContent } from "./commonmark-content";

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
