import { expect, test } from "bun:test";

import { EditorSelection, type Transaction } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";

import { isCommand, type Command } from "../shared/commands";

import {
  canFormat,
  captureFormatTarget,
  handleFormatKey,
  prepareFenceLanguage,
  registerFormatView,
  releaseFormatTarget,
  runInlineFormat,
} from "./inline-format-input";
import { createRawEditorState, rawText } from "./raw-buffer";

function fixture() {
  const fake = {
    state: createRawEditorState("abc").update({
      selection: EditorSelection.range(0, 3),
    }).state,
    hasFocus: true,
    composing: false,
    compositionStarted: false,
    focusCount: 0,
    dispatch(tx: Transaction) {
      this.state = tx.state;
    },
    focus() {
      this.hasFocus = true;
      this.focusCount++;
    },
  };
  const id = crypto.randomUUID();
  let allowed = true,
    ordinary = true;
  const commands: Command[] = [];
  const view = fake as unknown as EditorView;
  const remove = registerFormatView(
    view,
    id,
    () => allowed,
    () => ordinary,
    (c) => commands.push(c)
  );
  return {
    fake,
    view,
    id,
    commands,
    remove,
    permission: (v: boolean) => {
      allowed = v;
    },
    ordinary: (v: boolean) => {
      ordinary = v;
    },
  };
}
function languageFixture() {
  const f = fixture();
  const raw = "~~~js  title=甲\r\n1\n~~~\n\n~~~js  title=甲\r\n2\n~~~";
  const loaded = createRawEditorState(raw);
  f.fake.state = loaded.update({
    selection: { anchor: loaded.doc.length - 5 },
  }).state;
  const capture = captureFormatTarget()!;
  f.fake.hasFocus = false;
  const edit = prepareFenceLanguage(capture)!;
  expect(edit.language).toBe("js");
  return { ...f, raw, edit, capture };
}

test("palette language command requires both current document and single capture token", () => {
  const f = languageFixture();
  const type = "editFenceLanguage";
  expect(isCommand({ type, args: f.capture })).toBe(true);
  for (const args of [
    {},
    { documentId: f.id },
    { token: f.capture.token },
    { ...f.capture, language: "js" },
    { documentId: f.id, nativeToken: f.capture.token },
  ])
    expect(isCommand({ type, args })).toBe(false);
  expect(
    prepareFenceLanguage({ ...f.capture, documentId: crypto.randomUUID() })
  ).toBeUndefined();
  releaseFormatTarget(f.capture.token);
  expect(prepareFenceLanguage(f.capture)).toBeUndefined();
  expect(f.edit.apply("")).toBe(false);
  expect(f.edit.apply("x y")).toBe(false);
  expect(f.edit.apply("other-lang")).toBe(true);
  expect(f.edit.apply("js")).toBe(false);
  f.fake.state = f.fake.state.update({}).state;
  f.edit.restoreFocus();
  f.edit.restoreFocus();
  expect(f.fake.focusCount).toBe(1);
  expect(f.fake.state.field(rawText)).toBe(
    f.raw.replace("js  title=甲\r\n2", "other-lang  title=甲\r\n2")
  );
  f.remove();
});

test("language dialog never retargets on cancellation, permission loss, composition or tab change", () => {
  for (const reason of [
    "cancel",
    "permission",
    "composition",
    "selection",
    "edit",
    "tab",
    "release",
  ]) {
    const f = languageFixture();
    releaseFormatTarget(f.capture.token);
    if (reason === "cancel") f.edit.cancel();
    if (reason === "permission") f.permission(false);
    if (reason === "composition") f.fake.compositionStarted = true;
    if (reason === "selection")
      f.fake.state = f.fake.state.update({ selection: { anchor: 1 } }).state;
    if (reason === "edit")
      f.fake.state = f.fake.state.update({
        changes: { from: 0, insert: "\n" },
      }).state;
    if (reason === "release") f.remove();
    const other = reason === "tab" ? languageFixture() : undefined;
    const before = f.fake.state;
    expect(f.edit.apply("ts")).toBe(false);
    f.edit.cancel();
    f.edit.restoreFocus();
    expect(f.fake.focusCount).toBe(reason === "cancel" ? 1 : 0);
    expect(f.fake.state).toBe(before);
    if (other) expect(other.fake.state.field(rawText)).toBe(other.raw);
    other?.remove();
    f.remove();
  }
});

test("palette focus updates can refresh a language plan but never an existing dialog", () => {
  const f = languageFixture();
  f.fake.state = f.fake.state.update({}).state;
  expect(f.edit.apply("ts")).toBe(false);
  expect(canFormat("formatBold", f.capture)).toBe(false);
  const refreshed = prepareFenceLanguage(f.capture)!;
  releaseFormatTarget(f.capture.token);
  expect(refreshed.language).toBe("js");
  expect(refreshed.apply("go")).toBe(true);
  expect(f.fake.state.field(rawText)).toBe(
    f.raw.replace("js  title=甲\r\n2", "go  title=甲\r\n2")
  );
  f.remove();
});

test("palette handoff cannot rebind a language plan to another fence or changed text", () => {
  const f = languageFixture();
  const original = f.fake.state;
  f.fake.state = original.update({ selection: { anchor: 4 } }).state;
  expect(prepareFenceLanguage(f.capture)).toBeUndefined();
  f.fake.state = original.update({
    changes: { from: 3, to: 5, insert: "ts" },
  }).state;
  expect(prepareFenceLanguage(f.capture)).toBeUndefined();
  f.fake.state = original.update({}).state;
  f.permission(false);
  expect(prepareFenceLanguage(f.capture)).toBeUndefined();
  f.permission(true);
  f.fake.composing = true;
  expect(prepareFenceLanguage(f.capture)).toBeUndefined();
  f.remove();
});

test("a presentation update may restore focus but never authorize a stale language edit", () => {
  const f = languageFixture();
  releaseFormatTarget(f.capture.token);
  f.fake.state = f.fake.state.update({}).state;
  expect(f.edit.apply("ts")).toBe(false);
  f.edit.cancel();
  f.edit.restoreFocus();
  expect(f.fake.focusCount).toBe(1);
  f.remove();
});

test("palette captured editor survives its focus loss but rejects changed state and released view", () => {
  const f = fixture();
  const capture = captureFormatTarget()!;
  f.fake.hasFocus = false;
  expect(canFormat("formatBold", capture)).toBe(true);
  expect(runInlineFormat("formatBold", f.id)).toBe(false);
  expect(runInlineFormat("formatBold", capture.documentId, capture.token)).toBe(
    true
  );
  expect(f.fake.state.doc.toString()).toBe("**abc**");
  expect(f.fake.focusCount).toBe(1);
  const stale = captureFormatTarget()!;
  f.fake.state = f.fake.state.update({ selection: { anchor: 0 } }).state;
  expect(runInlineFormat("formatBold", f.id, stale.token)).toBe(false);
  f.remove();
  expect(canFormat("formatBold", stale)).toBe(false);
});
test("no editor focus cannot capture, IME/permission/current-view are rechecked", () => {
  const f = fixture();
  f.fake.hasFocus = false;
  expect(captureFormatTarget()).toBeUndefined();
  f.fake.hasFocus = true;
  const capture = captureFormatTarget()!;
  f.permission(false);
  expect(canFormat("formatBold", capture)).toBe(false);
  f.permission(true);
  f.fake.compositionStarted = true;
  expect(runInlineFormat("formatBold", f.id, capture.token)).toBe(false);
  f.fake.compositionStarted = false;
  const next = fixture();
  f.remove();
  expect(runInlineFormat("formatBold", next.id)).toBe(true);
  expect(runInlineFormat("formatBold", f.id, capture.token)).toBe(false);
  next.remove();
});

test("palette cancellation and old cleanup cannot authorize or remove a new target", () => {
  const f = fixture();
  const old = captureFormatTarget()!;
  releaseFormatTarget(old.token);
  expect(runInlineFormat("formatBold", f.id, old.token)).toBe(false);
  const removeNew = registerFormatView(
    f.view,
    f.id,
    () => true,
    () => true,
    () => undefined
  );
  f.remove();
  const next = captureFormatTarget()!;
  releaseFormatTarget(old.token);
  expect(canFormat("formatBold", next)).toBe(true);
  expect(
    isCommand({
      type: "formatBold",
      args: { documentId: f.id, token: next.token },
    })
  ).toBe(true);
  expect(
    isCommand({
      type: "formatBold",
      args: { documentId: f.id, token: "-".repeat(36) },
    })
  ).toBe(false);
  expect(
    isCommand({ type: "formatBold", args: { documentId: f.id, other: true } })
  ).toBe(false);
  removeNew();
});
test("local keys preserve existing shortcuts, consume permission denial, and avoid composition", () => {
  const f = fixture();
  const event = {
    key: "B",
    metaKey: true,
    shiftKey: true,
    ctrlKey: false,
    altKey: false,
    isComposing: false,
  } as KeyboardEvent;
  expect(handleFormatKey(event, f.view)).toBe(true);
  expect(f.commands[0]).toEqual({
    type: "formatBold",
    args: { documentId: f.id },
  });
  expect(isCommand(f.commands[0])).toBe(true);
  f.permission(false);
  expect(handleFormatKey(event, f.view)).toBe(true);
  expect(f.commands).toHaveLength(1);
  f.ordinary(false);
  expect(handleFormatKey(event, f.view)).toBe(false);
  f.ordinary(true);
  f.permission(true);
  f.fake.compositionStarted = true;
  expect(handleFormatKey(event, f.view)).toBe(false);
  f.fake.compositionStarted = false;
  expect(handleFormatKey({ ...event, shiftKey: false, key: "b" }, f.view)).toBe(
    false
  );
  expect(handleFormatKey({ ...event, shiftKey: false, key: "i" }, f.view)).toBe(
    false
  );
  expect(handleFormatKey({ ...event, key: "i" }, f.view)).toBe(true);
  expect(handleFormatKey({ ...event, shiftKey: false, key: "e" }, f.view)).toBe(
    true
  );
  expect(f.commands.map((c) => c.type)).toEqual([
    "formatBold",
    "formatItalic",
    "formatCode",
  ]);
  f.remove();
});
