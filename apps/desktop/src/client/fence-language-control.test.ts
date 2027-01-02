import { expect, test } from "bun:test";

import { foldEffect } from "@codemirror/language";
import { EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";

import { switchEditorMode } from "./editor-mode";
import { controlOffset, visibleFenceControl } from "./fence-language-control";
import {
  openFenceControl,
  prepareFenceLanguage,
  registerFormatView,
} from "./inline-format-input";
import { createRawEditorState, rawText, writePermission } from "./raw-buffer";

const raw =
  "~~~js  title=甲\r\n1\n~~~\n\n~~~js  title=甲\r\n2\n~~~\n\n~~~\nx\n~~~";
function at(n: number) {
  const initial = createRawEditorState(raw);
  return initial.update({ selection: { anchor: initial.doc.line(n).from } })
    .state;
}
const visible = (state: EditorState) =>
  visibleFenceControl(state, [{ from: 0, to: state.doc.length }]);

test("control belongs to the active closing line and is absent outside the visible ranges", () => {
  const state = at(6),
    last = state.doc.line(7);
  expect(visible(state)).toEqual({ language: "js", end: last.to });
  expect(visible(at(2))?.end).toBe(state.doc.line(3).to);
  expect(visible(at(10))).toEqual({ language: "", end: state.doc.length });
  expect(visible(at(4))).toBeUndefined();
  expect(
    visibleFenceControl(state, [{ from: 0, to: last.to - 1 }])
  ).toBeUndefined();
  expect(
    visibleFenceControl(state, [{ from: last.from, to: last.to }])
  ).toEqual(visible(state));
  expect(
    visible(state.update({ effects: switchEditorMode("source") }).state)
  ).toBeUndefined();
  expect(
    visible(
      state.update({
        effects: writePermission.reconfigure(EditorState.readOnly.of(true)),
      }).state
    )
  ).toBeUndefined();
  const first = at(1);
  expect(
    visible(
      first.update({
        effects: foldEffect.of({
          from: first.doc.line(1).to,
          to: first.doc.line(3).to,
        }),
      }).state
    )
  ).toBeUndefined();
  for (const text of ["> ~~~js\n> x\n> ~~~", "~~~js\nx", "~~~a/b\nx\n~~~"])
    expect(visible(createRawEditorState(text))).toBeUndefined();
});

test("quoted code uses the closing line of its own block only", () => {
  const state = createRawEditorState(
    "> ~~~js\n> a\n> ~~~\n>\n> > ~~~js\n> > b\n> > ~~~\n\n后文"
  );
  for (const line of [2, 6]) {
    const current = state.update({
      selection: { anchor: state.doc.line(line).to },
    }).state;
    expect(visible(current)).toEqual({
      language: "js",
      end: state.doc.line(line + 1).to,
    });
    expect(
      visibleFenceControl(current, [{ from: 0, to: state.doc.line(line).to }])
    ).toBeUndefined();
  }
  for (const line of [1, 4, 8, 9])
    expect(
      visible(
        state.update({ selection: { anchor: state.doc.line(line).from } }).state
      )
    ).toBeUndefined();
});

test("adjacent list items with identical languages target their own closer", () => {
  const state = createRawEditorState(
    "- ~~~js\n  a\n  ~~~\n- ~~~js\n  b\n  ~~~"
  );
  for (const line of [2, 5]) {
    const current = state.update({
      selection: { anchor: state.doc.line(line).to },
    }).state;
    expect(visible(current)).toEqual({
      language: "js",
      end: state.doc.line(line + 1).to,
    });
    expect(
      visible(
        state.update({ selection: { anchor: state.doc.line(line - 1).from } })
          .state
      )
    ).toBeUndefined();
  }
});

test("narrow, wrapped or occupied closing lines keep space for the caret", () => {
  expect(controlOffset(160, 40, 22, 22)).toEqual({ left: 76, top: 2 });
  expect(controlOffset(122, 40, 22, 22)).toBeUndefined();
  expect(controlOffset(360, 320, 22, 22)).toBeUndefined();
  expect(controlOffset(360, 20, 44, 22)).toBeUndefined();
  expect(controlOffset(360, 20, 15, 15)).toBeUndefined();
});

test("control routes through a short-lived command and never borrows another view", () => {
  const state = at(6);
  const fake = {
    state,
    hasFocus: true,
    composing: false,
    compositionStarted: false,
  };
  const view = fake as unknown as EditorView;
  let allowed = true,
    calls = 0;
  let edit: ReturnType<typeof prepareFenceLanguage>;
  let captured: Parameters<typeof prepareFenceLanguage>[0] | undefined;
  const register = (v: EditorView) =>
    registerFormatView(
      v,
      crypto.randomUUID(),
      () => allowed,
      () => true,
      (command) => {
        expect(command.type).toBe("editFenceLanguage");
        if (command.type !== "editFenceLanguage") return;
        calls++;
        edit = prepareFenceLanguage(command.args);
        expect(edit?.language).toBe("js");
        captured = command.args;
      }
    );
  const release = register(view);
  openFenceControl(view, at(2));
  for (const reason of ["composing", "compositionStarted"] as const) {
    fake[reason] = true;
    openFenceControl(view, state);
    fake[reason] = false;
  }
  fake.hasFocus = false;
  openFenceControl(view, state);
  fake.hasFocus = true;
  allowed = false;
  openFenceControl(view, state);
  allowed = true;
  expect(calls).toBe(0);
  openFenceControl(view, state);
  expect(calls).toBe(1);
  expect(prepareFenceLanguage(captured!)).toBeUndefined();
  const other = register({ ...fake } as unknown as EditorView);
  openFenceControl(view, state);
  expect(calls).toBe(1);
  expect(edit?.apply("python")).toBe(false);
  expect(state.field(rawText)).toBe(raw);
  release();
  other();
});
