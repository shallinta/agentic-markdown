import { expect, test } from "bun:test";

import {
  MAX_IMAGE_BYTES,
  type LocalImageRequest,
} from "../shared/local-images";

import { createDualActiveEditorLab } from "./dual-readonly-editor-lab";
import { sampleEditorCaches } from "./editor-cache-snapshot";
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
  retainedImageBytes: 0,
  presentationBytes: 0,
  accountedBytes: 0,
  reservedImageBytes: 0,
  inflightLimitBytes: 0,
};
const inflightLimitBytes = Math.ceil(MAX_IMAGE_BYTES / 3) * 4 * 2;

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
    const base = { ...empty, visibleTreeBytes: trees, accountedBytes: trees };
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
      accountedBytes: trees + 136,
    };
    const before = c.getSnapshot();
    expect(sample()).toEqual(full);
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
  expect(initial.backgroundTreeBytes).toBeGreaterThan(0);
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
