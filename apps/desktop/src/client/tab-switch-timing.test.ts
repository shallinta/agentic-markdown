import { expect, test } from "bun:test";

import { editorFaultSession } from "./editor-fault";
import { createRawEditorState } from "./raw-buffer";
import { createTabSwitchTiming } from "./tab-switch-timing";

function setup() {
  let time = 100;
  let visible = true;
  let counter = 0;
  const frames = new Map<number, () => void>();
  const listeners = new Set<() => void>();
  const timing = createTabSwitchTiming({
    now: () => time,
    frame(run) {
      frames.set(++counter, run);
      return counter;
    },
    cancel: (id) => frames.delete(id),
    visible: () => visible,
    watchVisibility(stop) {
      listeners.add(stop);
      return () => listeners.delete(stop);
    },
  });
  const editors = new Map(
    ["a", "b"].map((id) => [id, { state: createRawEditorState(id) }])
  );
  let documentId = "a";
  const tabs = {
    getSnapshot: () => ({ snapshot: { documentId } }),
    getEditor: (id: string) => editors.get(id),
    activateTab: (id: string) => {
      documentId = id;
      time += 2;
    },
  };
  return {
    timing,
    tabs,
    editors,
    click: (id: string) => timing.activate(tabs, id),
    mount(id: string, cost = 3) {
      time += cost;
      return timing.mounted(editors.get(id)!.state.field(editorFaultSession));
    },
    frame() {
      time += 10;
      const callbacks = [...frames.values()];
      frames.clear();
      for (const callback of callbacks) callback();
    },
    hide() {
      visible = false;
      for (const stop of listeners) stop();
    },
    drained() {
      expect(listeners.size).toBe(0);
      expect(frames.size).toBe(0);
    },
  };
}

test("only cross-tab buttons time a matching mount and two frames from one origin", () => {
  const t = setup();
  t.click("a");
  t.click("b");
  t.mount("b");
  t.frame();
  expect(t.timing.read().completed).toBe(0);
  t.frame();
  expect(t.timing.read()).toEqual({
    completed: 1,
    interrupted: 0,
    recent: [[2, 5, 15, 25]],
  });
  t.drained();
});

test("a synchronous mount can precede the activation return", () => {
  const t = setup();
  const activate = t.tabs.activateTab;
  t.tabs.activateTab = (id) => {
    t.mount(id);
    activate(id);
  };
  t.click("b");
  t.frame();
  t.frame();
  expect(t.timing.read().recent).toEqual([[5, 3, 15, 25]]);
  t.drained();
});

test("wrong mount, replaced session, fault, hidden document or unmount interrupt the sample", () => {
  for (const change of ["wrong", "replaced", "fault", "hidden", "unmount"]) {
    const t = setup();
    t.click("b");
    const stop = t.mount(change === "wrong" ? "a" : "b");
    t.frame();
    if (change === "replaced")
      t.editors.set("b", { state: createRawEditorState("b") });
    if (change === "fault")
      t.editors.get("b")!.state.field(editorFaultSession).fault = "parser";
    if (change === "hidden") t.hide();
    if (change === "unmount") stop!();
    t.frame();
    expect(t.timing.read()).toEqual({
      completed: 0,
      interrupted: 1,
      recent: [],
    });
    t.drained();
  }
});

test("a superseded cleanup cannot cancel the newer activation", () => {
  const t = setup();
  t.click("b");
  const stop = t.mount("b");
  t.frame();
  t.click("a");
  stop!();
  t.mount("a");
  t.frame();
  t.frame();
  expect(t.timing.read()).toEqual({
    completed: 1,
    interrupted: 1,
    recent: [[2, 5, 15, 25]],
  });
  t.drained();
});

test("rejected activation and exception preserve the controller outcome", () => {
  const t = setup();
  t.tabs.activateTab = () => undefined;
  t.click("b");
  t.tabs.activateTab = () => {
    throw new Error("rejected");
  };
  expect(() => t.click("b")).toThrow("rejected");
  expect(t.timing.read()).toEqual({ completed: 0, interrupted: 2, recent: [] });
  t.drained();
});

test("history is bounded and sampled by value", () => {
  const t = setup();
  for (let i = 0; i < 14; i++) {
    const id = i % 2 ? "a" : "b";
    t.click(id);
    t.mount(id, i);
    t.frame();
    t.frame();
  }
  const sample = t.timing.read();
  expect(sample.completed).toBe(14);
  expect(sample.recent.length).toBe(12);
  sample.recent[0][1] = -1;
  expect(t.timing.read().recent[0]).toEqual([2, 4, 14, 24]);
  t.drained();
});
