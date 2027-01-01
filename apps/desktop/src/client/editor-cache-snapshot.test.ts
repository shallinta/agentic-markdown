import { expect, test } from "bun:test";

import {
  MAX_IMAGE_BYTES,
  MAX_IMAGE_CACHE_BYTES,
  type LocalImageRequest,
} from "../shared/local-images";

import { createDualActiveEditorLab } from "./dual-readonly-editor-lab";
import { createEditingImagePool } from "./editing-image-pool";
import {
  createMainImageSample,
  sampleEditorCaches,
} from "./editor-cache-snapshot";
import {
  headingStructureReady,
  headingStructureSteps,
} from "./heading-structure";
import { measureMarkdownTrees } from "./markdown-tree-inventory";
import { createRawEditorState } from "./raw-buffer";
import { createSharedEditingImageBudget } from "./shared-editing-image-budget";

const noop = () => undefined;
const success = (request: LocalImageRequest) => ({
  protocolVersion: 1,
  requestId: request.requestId,
  ok: true,
  mime: "image/png",
  data: "AAAA",
  width: 2,
  height: 3,
  identity: "a".repeat(64),
});
const empty = {
  visibleTreeBytes: 0,
  backgroundTreeBytes: 0,
  visibleIndexBytes: 0,
  backgroundIndexBytes: 0,
  protectedBytes: 0,
  backgroundOnlyBytes: 0,
  retainedImageBytes: 0,
  presentationBytes: 0,
  accountedBytes: 0,
  reservedImageBytes: 0,
  inflightLimitBytes: 0,
};
const inflightLimitBytes = Math.ceil(MAX_IMAGE_BYTES / 3) * 4 * 2;

const noTrees = {
  measureMarkdownTrees: () => measureMarkdownTrees(new Map(), () => "active"),
};

test("main view registration is lazy and cleanup belongs to one mount", () => {
  const images = createMainImageSample();
  let reads = 0;
  const read = () => ({ retained: ++reads, presentation: 0, inflight: 0 });
  const first = images.mount(read);
  const second = images.mount(read);
  first.release();
  expect(reads).toBe(0);
  expect(sampleEditorCaches(noTrees, images).accountedBytes).toBe(1);
  const last = images.mount(noop);
  expect(sampleEditorCaches(noTrees, images)).toEqual(empty);
  last.release();
  expect(sampleEditorCaches(noTrees, images)).toEqual(empty);
  second.release();
  expect(reads).toBe(1);
});

test("only the current view forwards image growth and only live costs reduce capacity", () => {
  const images = createMainImageSample(true);
  const samples: number[] = [];
  const stop = images.onGrowth(() => samples.push(images.remainingLiveBytes()));
  const read = () => ({ retained: 32, presentation: 48, inflight: 512 });
  const old = images.mount(read);
  const live = images.mount(read);
  old.notifyGrowth!();
  old.release();
  expect(samples).toEqual([]);
  live.notifyGrowth!();
  expect(samples).toEqual([MAX_IMAGE_CACHE_BYTES - 80]);
  stop();
  live.notifyGrowth!();
  live.release();
  expect(images.remainingLiveBytes()).toBe(MAX_IMAGE_CACHE_BYTES);
  expect(samples).toHaveLength(1);
});

test("main sample follows pool replacement and ignores late images", async () => {
  const images = createMainImageSample();
  const sample = () => sampleEditorCaches(noTrees, images);
  let finish: () => void = noop;
  const old = createEditingImagePool(
    "old",
    (request) =>
      new Promise((resolve) => {
        finish = () => resolve(success(request));
      })
  );
  const next = createEditingImagePool("next", (request) =>
    Promise.resolve(success(request))
  );
  let current = old;
  const mounted = images.mount(() => current.diagnostics());
  try {
    old.acquire("a.png", noop);
    expect(sample()).toEqual({ ...empty, inflightLimitBytes });
    current = next;
    expect(sample()).toEqual(empty);
    finish();
    await Bun.sleep(0);
    expect(old.diagnostics().retained).toBe(32);
    expect(sample()).toEqual(empty);
    next.acquire("b.png", noop);
    next.acquire("%62.png", noop);
    await Bun.sleep(0);
    expect(sample()).toEqual({
      ...empty,
      retainedImageBytes: 32,
      presentationBytes: 48,
      protectedBytes: 80,
      accountedBytes: 80,
    });
    mounted.release();
    expect(sample()).toEqual(empty);
  } finally {
    old.dispose();
    next.dispose();
  }
});

test("one snapshot counts live displays, not reserved or in-flight capacity", async () => {
  const {
    controller: c,
    documents: [first, second],
    dispose,
  } = await createDualActiveEditorLab();
  const images = createSharedEditingImageBudget(undefined, () => noop);
  const sample = () => sampleEditorCaches(c, images);
  const views = [first, second].map((d) =>
    c.registerVisibleImageView(d.documentId)!
  );
  let reads = 0;
  const read = (request: LocalImageRequest) => {
    reads++;
    return Promise.resolve(success(request));
  };
  const a = images.attach(first.handle, read);
  const b = images.attach(second.handle, read);
  try {
    const trees = c.measureMarkdownTrees().accountedBytes;
    expect(trees).toBeGreaterThan(0);
    const base = {
      ...empty,
      visibleTreeBytes: trees,
      protectedBytes: trees,
      accountedBytes: trees,
    };
    expect(sample()).toEqual(base);
    const left = a.acquire("a.png", noop)!;
    const duplicate = a.acquire("%61.png", noop)!;
    const right = b.acquire("a.png", noop)!;
    expect(sample()).toEqual({ ...base, inflightLimitBytes });
    await Bun.sleep(0);
    expect(right.getSnapshot().status).toBe("ready");
    // Two independent results at 8+24 each, three leases at 24 each.
    const full = {
      ...base,
      retainedImageBytes: 64,
      presentationBytes: 72,
      protectedBytes: trees + 136,
      accountedBytes: trees + 136,
    };
    const before = c.getSnapshot();
    expect(sample()).toEqual(full);
    // A parser-only sample cannot report the split lab's image pool as its own.
    expect(sampleEditorCaches(c)).toEqual(base);
    expect(sample()).toEqual(full);
    expect(reads).toBe(2);
    expect(c.getSnapshot()).toBe(before);
    c.activateTab(second.documentId);
    expect(sample()).toEqual(full);
    b.beginEdit();
    right.release();
    const pending = {
      ...base,
      retainedImageBytes: 32,
      presentationBytes: 48,
      protectedBytes: trees + 80,
      accountedBytes: trees + 80,
      reservedImageBytes: 56,
    };
    expect(sample()).toEqual(pending);
    const back = b.acquire("a.png", noop)!;
    expect(sample()).toEqual({ ...pending, inflightLimitBytes });
    await Bun.sleep(0);
    expect(sample()).toEqual(full);
    expect(reads).toBe(3);
    left.release();
    duplicate.release();
    back.release();
    expect(sample()).toEqual(base);
    for (const view of views) view.release();
    await c.closeTab(first.documentId);
    await c.closeTab(second.documentId);
    expect(sample()).toEqual(empty);
  } finally {
    a.dispose();
    b.dispose();
    dispose();
  }
});

test("background-only tree cost excludes shared roots and late replies stay uncharged", async () => {
  const images = createSharedEditingImageBudget();
  const shared = { state: createRawEditorState("# shared") };
  const editors = new Map([
    ["hidden", shared],
    ["other", { state: createRawEditorState("# own") }],
    ["active", shared],
  ]);
  const controller = {
    measureMarkdownTrees: () =>
      measureMarkdownTrees(editors, (id) =>
        id === "active" ? "active" : "background"
      ),
  };
  const sample = () => sampleEditorCaches(controller, images);
  const initial = sample();
  expect(sampleEditorCaches(controller)).toEqual(initial);
  expect(initial.backgroundTreeBytes).toBeGreaterThan(0);
  expect(initial.backgroundOnlyBytes).toBe(initial.backgroundTreeBytes);
  expect(initial.visibleTreeBytes).toBeGreaterThan(0);
  expect(initial.accountedBytes).toBe(
    initial.backgroundTreeBytes + initial.visibleTreeBytes
  );
  editors.delete("other");
  expect(sample().backgroundTreeBytes).toBe(0);
  editors.clear();
  const scope = images.attach("testing", (r) => Promise.resolve(success(r)));
  scope.acquire("a.png", noop);
  scope.dispose();
  expect(sample()).toEqual({ ...empty, inflightLimitBytes });
  await Bun.sleep(0);
  expect(sample()).toEqual(empty);
});

test("shared structure arrays and code items belong to their highest priority user", () => {
  const state = createRawEditorState(
    "---\nname: demo\n---\n\n# 标题\n\n~~~ts\nlet n = 1\n~~~\n"
  );
  const steps = headingStructureSteps(state);
  let step = steps.next();
  while (!step.done) step = steps.next();
  const index = step.value;
  expect(index.frontmatter).toBeTruthy();
  expect(index.sections).toHaveLength(1);
  expect(index.code).toHaveLength(1);
  const entry = (value: typeof index) => ({
    state: state.update({ effects: headingStructureReady.of(value) }).state,
  });
  const active = entry(index);
  const visible = entry({ ...index });
  const background = entry({ ...index, code: [...index.code] });
  const editors = new Map([
    ["background", background],
    ["alias", active],
    ["visible", visible],
    ["active", active],
  ]);
  const measure = () =>
    measureMarkdownTrees(editors, (id) =>
      id === "active" ? "active" : id === "visible" ? "visible" : "background"
    );
  const pool = createSharedEditingImageBudget();
  const sample = () =>
    sampleEditorCaches({ measureMarkdownTrees: measure }, pool);
  // Root, frontmatter, two arrays with one slot each, two records and "ts".
  const full = 64 + 64 + 2 * 32 + 2 * 64 + 4;
  expect(measure().indexBytesByRole).toEqual({
    active: full,
    visible: 64,
    background: 96,
  });
  const before = sample();
  expect(before.visibleIndexBytes).toBe(full + 64);
  expect(before.protectedBytes).toBe(before.visibleTreeBytes + full + 64);
  expect(before.backgroundTreeBytes).toBe(0);
  expect(before.backgroundIndexBytes).toBe(96);
  expect(before.backgroundOnlyBytes).toBe(96);
  expect(before.accountedBytes).toBe(before.protectedBytes + 96);
  editors.delete("active");
  expect(measure().indexBytesByRole).toEqual({
    active: 0,
    visible: full,
    background: 160,
  });
  editors.delete("visible");
  expect(sample().backgroundOnlyBytes).toBe(before.accountedBytes - 64);
  expect(sample().protectedBytes).toBe(0);
});
