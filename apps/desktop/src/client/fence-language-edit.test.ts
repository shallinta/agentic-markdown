import { expect, test } from "bun:test";

import { redo, undo, undoDepth } from "@codemirror/commands";
import { ensureSyntaxTree } from "@codemirror/language";
import { EditorState, type Transaction } from "@codemirror/state";

import type { DocumentSnapshot } from "../shared/documents";
import { analyzeTextFidelity } from "../shared/text-fidelity";

import { parseReadingMarkdown } from "./canonical-parser";
import { createDocumentController } from "./documents";
import { editorFaultSession } from "./editor-fault";
import { switchEditorMode } from "./editor-mode";
import {
  currentFenceLanguage,
  fenceLanguageTarget,
} from "./fence-language-edit";
import { LONG_LINE_UNITS } from "./long-line-protection";
import { createRawEditorState, rawText, writePermission } from "./raw-buffer";
import { requestText, savedReply } from "./save-test-helper";

test("single caret owns only its top-level closed fence, including the final line edge", () => {
  const state = createRawEditorState("a\n\n~~~\nx\n~~~\n\nb");
  for (let anchor = 0; anchor <= state.doc.length; anchor++) {
    const at = state.update({ selection: { anchor } }).state;
    expect(currentFenceLanguage(at)?.language).toBe(
      anchor >= 3 && anchor <= 12 ? "" : undefined
    );
  }
  expect(
    currentFenceLanguage(
      state.update({ selection: { anchor: 3, head: 5 } }).state
    )
  ).toBeUndefined();
  const eof = createRawEditorState("~~~ts\nx\n~~~");
  expect(
    currentFenceLanguage(
      eof.update({ selection: { anchor: eof.doc.length } }).state
    )?.language
  ).toBe("ts");
});

test("language edits keep the raw delimiter, suffix, body and mixed line endings", () => {
  for (const mark of ["~~~", "\x60".repeat(5)])
    for (const [prefix, gap, language, suffix, next] of [
      ["\ufeff", "", "js", "", "C++"],
      ["  ", "  ", "JS", "  {1,3} title=甲  ", "python"],
      ["   ", "\t", "py", "\tmeta  甲🙂", "custom-lang"],
      ["", "", "", "", "js"],
      ["", " \t ", "", "", "C#"],
      [" ", "", "my.dsl", "  \t", ""],
      ["", "", "X".repeat(64), " opt", "yMl"],
    ]) {
      const raw = (name: string) =>
        prefix +
        mark +
        gap +
        name +
        suffix +
        "\r\n  甲🙂\r\n\n   hello\r  " +
        mark +
        mark +
        "   \n";
      const initial = createRawEditorState(raw(language));
      const target = fenceLanguageTarget(initial, prefix.length)!;
      expect(target.language).toBe(language);
      expect(target.hasMetadata).toBe(!!suffix.trim());
      expect(target.transaction(initial, language)).toBeUndefined();
      if (target.hasMetadata)
        expect(target.transaction(initial, "")).toBeUndefined();
      const tx = target.transaction(initial, next)!;
      let state = tx.state;
      expect(state.field(rawText)).toBe(raw(next));
      const before = parseReadingMarkdown(raw(language)).children[0];
      const after = parseReadingMarkdown(state.field(rawText)).children[0];
      if (before.type !== "code" || after.type !== "code")
        throw Error("expected code");
      expect(after.lang).toBe(next || null);
      expect(after.value).toBe(before.value);
      expect(after.meta).toBe(before.meta);
      const history = {
        get state() {
          return state;
        },
        dispatch(t: Transaction) {
          state = t.state;
        },
      };
      expect(undoDepth(state)).toBe(1);
      expect(undo(history)).toBe(true);
      expect(state.field(rawText)).toBe(raw(language));
      expect(redo(history)).toBe(true);
      expect(state.field(rawText)).toBe(raw(next));
    }
});

test("only literal unambiguous language names are editable", () => {
  const state = createRawEditorState("~~~js\n~~~");
  const target = fenceLanguageTarget(state, 0)!;
  for (const token of [
    "j&#115;",
    "{1,3}",
    "title=甲",
    "a b",
    "foo\u00a0bar",
    "a\tb",
    "b\n",
    "\r",
    "a\u202eb",
    "\x60js",
    "~x",
    "a\u0000b",
    "x".repeat(65),
  ]) {
    expect(target.transaction(state, token)).toBeUndefined();
    if (!/[ \t\r\n]/.test(token))
      expect(
        fenceLanguageTarget(createRawEditorState("~~~" + token + "\n~~~"), 0)
      ).toBeUndefined();
  }
});

test("stale, unavailable, source, read-only or faulted editors refuse the edit", () => {
  const state = createRawEditorState("~~~js\nx\n~~~");
  const target = fenceLanguageTarget(state, 0)!;
  for (const current of [
    undefined,
    createRawEditorState(state.sliceDoc()),
    state.update({ selection: { anchor: 1 } }).state,
    state.update({ changes: { from: 3, to: 5, insert: "ts" } }).state,
  ])
    expect(target.transaction(current, "ts")).toBeUndefined();
  for (const effects of [
    switchEditorMode("source"),
    writePermission.reconfigure(EditorState.readOnly.of(true)),
  ])
    expect(
      fenceLanguageTarget(state.update({ effects }).state, 0)
    ).toBeUndefined();
  expect(
    fenceLanguageTarget(EditorState.create({ doc: state.doc }), 0)
  ).toBeUndefined();
  expect(
    fenceLanguageTarget(
      createRawEditorState(state.sliceDoc(), [], false, { parserPaused: true }),
      0
    )
  ).toBeUndefined();
  state.field(editorFaultSession).fault = "presentation";
  expect(target.transaction(state, "ts")).toBeUndefined();
  expect(fenceLanguageTarget(state, 0)).toBeUndefined();
});

test("reject non-opening coordinates, unclosed, nested and protected blocks", () => {
  for (const raw of [
    "~~~js\n",
    "~~~js\nx\n~~",
    "~~~js\nx\n\x60\x60\x60",
    "~~~js\nx\n~~~tail",
    "    ~~~js\n    ~~~",
    "> ~~~js\n> x\n> ~~~",
    "- ~~~js\n  x\n  ~~~",
    "~~~js\n" + "a".repeat(LONG_LINE_UNITS) + "\n~~~",
    "~~~js\n" + "~".repeat(LONG_LINE_UNITS),
    "~~~js " + "x".repeat(LONG_LINE_UNITS) + "\n~~~",
  ])
    expect(
      fenceLanguageTarget(createRawEditorState(raw), raw.indexOf("~"))
    ).toBeUndefined();
  const state = createRawEditorState("~~~js\nx\n~~~");
  for (const at of [-1, 0.5, 1, 3, 6, 8, 11, 12, NaN])
    expect(fenceLanguageTarget(state, at)).toBeUndefined();
  const loaded = createRawEditorState(
    "~~~x " + "a".repeat(LONG_LINE_UNITS - 6) + "\n~~~"
  );
  // Only the test waits for a large fixture. Production never forces parsing.
  expect(ensureSyntaxTree(loaded, loaded.doc.length, 2000)).not.toBeNull();
  const near = loaded.update({}).state;
  const target = fenceLanguageTarget(near, 0)!;
  expect(target.transaction(near, "js")).toBeUndefined();
});

test("only the selected opener changes through the controller and save transport", async () => {
  const text =
    "\ufeff甲\r\n\r\n~~~js  title=乙\nx\r~~~\n\n~~~js  title=乙\r\nx\n~~~";
  const snapshot: DocumentSnapshot = {
    documentId: crypto.randomUUID(),
    handle: crypto.randomUUID(),
    fileName: "lang.md",
    revision: 1,
    hash: "a".repeat(64),
    text,
    byteLength: new TextEncoder().encode(text).length,
    fidelity: analyzeTextFidelity(text),
    writeCapability: { writable: true, reason: "writable" },
  };
  let sent = "";
  const c = createDocumentController({
    selectDocument: (req) => Promise.resolve({ ...req, ok: true, snapshot }),
    readDocument: (req) => Promise.resolve({ ...req, ok: true, snapshot }),
    cancelDocument: () => Promise.resolve(),
    releaseDocument: () => Promise.resolve(),
    saveDocument: (req) => {
      sent = requestText(req, snapshot);
      return Promise.resolve(savedReply(req, snapshot));
    },
  });
  try {
    await c.select();
    const id = snapshot.documentId;
    const state = c.getEditor(id)!.state;
    const target = fenceLanguageTarget(
      state,
      state.sliceDoc().lastIndexOf("~~~js")
    )!;
    expect(c.updateEditor(id, target.transaction(state, "python")!)).toBe(true);
    const expected = text.replace("js  title=乙\r\n", "python  title=乙\r\n");
    expect(c.getEditor(id)!.state.field(rawText)).toBe(expected);
    expect(c.runHistory("undo")).toBe(true);
    expect(c.isDirty(id)).toBe(false);
    expect(c.runHistory("redo")).toBe(true);
    await c.save();
    expect(sent).toBe(expected);
    expect(c.isDirty(id)).toBe(false);
  } finally {
    c.dispose();
  }
});
