import { expect, test } from "bun:test";

import { undoDepth } from "@codemirror/commands";
import { ensureSyntaxTree, syntaxTree } from "@codemirror/language";
import { Compartment, type EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

import { safeSourceEffects, switchEditorMode } from "./editor-mode";
import { fenceLineNumbers } from "./fence-line-numbers";
import { codeToggleTransaction } from "./heading-folding";
import {
  headingStructureReady,
  headingStructureSteps,
} from "./heading-structure";
import { liveDecorations } from "./live-formatting";
import { createRawEditorState, rawText } from "./raw-buffer";

function numbers(
  state: EditorState,
  ranges = [{ from: 0, to: state.doc.length }]
) {
  const rows: [number, string, string][] = [];
  liveDecorations(state, ranges).between(0, state.doc.length, (from, to, d) => {
    const { attributes } = d.spec as { attributes?: Record<string, string> };
    if (attributes?.["data-fence-line"]) {
      const line = state.doc.lineAt(from);
      expect(from).toBe(line.from);
      expect(to).toBe(from);
      rows.push([line.number, attributes["data-fence-line"], attributes.style]);
    }
  });
  return rows;
}

const enabled = fenceLineNumbers.of(true);
const two = "--fence-digits: 2ch";

test("only top-level fence bodies count, including blank and final unclosed rows", () => {
  const raw = [
    "\uFEFF~~~js",
    "",
    "中文📄",
    "",
    "~~~",
    "",
    "~~~",
    "~~~",
    "",
    "    indent",
    "",
    "> ~~~",
    "> quote",
    "> ~~~",
    "",
    "- ~~~",
    "  list",
    "  ~~~",
    "",
    "````unknown",
    "tail",
    "```",
  ].join("\n");
  for (const eol of ["\n", "\r\n", "\r"]) {
    for (const suffix of ["", eol]) {
      const text = raw.replaceAll("\n", eol) + suffix;
      const state = createRawEditorState(text, enabled);
      expect(numbers(state)).toEqual([
        [2, "1", two],
        [3, "2", two],
        [4, "3", two],
        [21, "1", two],
        [22, "2", two],
      ]);
      expect(state.field(rawText)).toBe(text);
    }
  }
});

test("partial viewport numbers are absolute within their block, never per visual line", () => {
  const state = createRawEditorState(
    "before\n\n~~~\n" + "row\n".repeat(100) + "~~~",
    enabled
  );
  const from = state.doc.line(102).from;
  const to = state.doc.line(103).to;
  expect(
    numbers(state, [
      { from, to },
      { from: from + 1, to },
    ])
  ).toEqual([
    [102, "99", "--fence-digits: 3ch"],
    [103, "100", "--fence-digits: 3ch"],
  ]);
  const long = createRawEditorState(
    "~~~\n" + "x".repeat(12000) + "\n~~~",
    enabled
  );
  expect(ensureSyntaxTree(long, long.doc.length, 1000)).not.toBeNull();
  expect(
    numbers(long, [
      { from: 4, to: 120 },
      { from: 5000, to: 7000 },
    ])
  ).toEqual([[2, "1", two]]);
});

test("display changes preserve selection, grammar, undo and exact source", () => {
  const preference = new Compartment();
  const text = "~~~js\r\nx\r\n~~~";
  const state = createRawEditorState(text, preference.of([]));
  expect(numbers(state)).toEqual([]);
  const tree = syntaxTree(state);
  const shown = state.update({
    effects: preference.reconfigure(enabled),
  }).state;
  expect(numbers(shown)).toEqual([[2, "1", two]]);
  expect(shown.doc).toBe(state.doc);
  expect(shown.selection).toBe(state.selection);
  expect(shown.field(rawText)).toBe(text);
  expect(syntaxTree(shown)).toBe(tree);
  expect(undoDepth(shown)).toBe(0);
  const css = (s: EditorState) =>
    s
      .facet(EditorView.styleModule)
      .map((m) => m.getRules())
      .join("\n");
  expect(css(shown)).toContain("attr(data-fence-line)");
  for (const effects of [switchEditorMode("source"), safeSourceEffects()])
    expect(css(shown.update({ effects }).state)).not.toContain(
      "attr(data-fence-line)"
    );
  const edited = shown.update({
    changes: { from: shown.doc.line(2).from, insert: "y\n" },
  }).state;
  expect(numbers(edited)).toEqual([
    [2, "1", two],
    [3, "2", two],
  ]);
  expect(
    numbers(edited.update({ effects: preference.reconfigure([]) }).state)
  ).toEqual([]);
});

test("a folded fence never numbers the summary or hidden rows", () => {
  for (const end of ["\n~~~", "\n", ""]) {
    const state = createRawEditorState("~~~\na\nb" + end, enabled);
    const task = headingStructureSteps(state);
    let next = task.next();
    while (!next.done) next = task.next();
    const ready = state.update({
      effects: headingStructureReady.of(next.value),
    }).state;
    const code = next.value.code[0];
    const folded = codeToggleTransaction(ready, code)!.state;
    expect(numbers(folded)).toEqual([]);
    expect(numbers(codeToggleTransaction(folded, code)!.state)).toEqual(
      numbers(ready)
    );
  }
});
