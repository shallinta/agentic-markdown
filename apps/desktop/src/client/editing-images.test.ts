import { expect, test } from "bun:test";

import type { TransactionSpec } from "@codemirror/state";
import { EditorView, type WidgetType } from "@codemirror/view";
import type { ViewUpdate } from "@codemirror/view";

import { localImageReference } from "../shared/local-images";

import { createEditingImagePool } from "./editing-image-pool";
import {
  editingImageField,
  editingImagesEffect,
  type EditingImageItem,
  currentImageCandidates,
  iterateImageCandidates,
  EditingImages,
  registerEditingImages,
  setImageSummaryWorkerFactory,
  visibleInlineImagePaths,
} from "./editing-images";
import { summarizeImages } from "./image-summary";
import type { ImageSummaryWorker } from "./image-summary-owner";
import { createRawEditorState, rawText } from "./raw-buffer";
import { createSharedEditingImageBudget } from "./shared-editing-image-budget";

test("renewal and the image worker agree on escapes, entities and URL decoding", () => {
  for (const url of [
    "a&amp;b.png",
    "a%26amp%3Bb.png",
    "<a&amp;b.png>",
    "a&#46;png",
    "foo\\(1\\).png",
    "a\\&amp;b.png",
    "a&#x80;.png",
    "a%2520b.png",
    "a&#47;b.png",
  ]) {
    const raw = `![a](${url})\n\nend`;
    const state = createRawEditorState(raw).update({
      selection: { anchor: raw.length },
    }).state;
    const { sources } = summarizeImages(raw);
    const paths = visibleInlineImagePaths(state, [{ from: 0, to: raw.length }]);
    const expected = localImageReference(sources[0].url);
    if (expected === null) throw Error("Expected a local fixture");
    expect([...paths]).toEqual([expected]);
  }
});

test("renewal hints skip selected, hidden, protected and indirect images", () => {
  const raw = [
    "![first](%61.png)",
    "![second](<file name.png>)",
    "[link](not.png)",
    "![ref][id]",
    "[id]: indirect.png",
    "`![code](code.png)`",
    "![remote](https://example.com/r.png)",
    "![large](large.png)" + "x".repeat(10000),
    "![hidden](hidden.png)",
    "end",
  ].join("\n\n");
  const state = createRawEditorState(raw).update({
    selection: { anchor: raw.length },
  }).state;
  const ranges = [{ from: 0, to: raw.indexOf("![hidden]") }];
  expect([...visibleInlineImagePaths(state, ranges)]).toEqual([
    "a.png",
    "file name.png",
  ]);
  const selected = state.update({ selection: { anchor: 2 } }).state;
  expect([...visibleInlineImagePaths(selected, ranges)]).toEqual([
    "file name.png",
  ]);
  const removed = state.update({
    changes: { from: 0, to: raw.indexOf("[link]") },
  }).state;
  expect(visibleInlineImagePaths(removed, [{ from: 0, to: 100 }]).size).toBe(0);
});

test("direct StateField supplies multiline inline replacement, selection reveals raw without editing", () => {
  const raw = "before\n\n![a\nb](a.png)\n\nafter",
    summary = summarizeImages(raw),
    pool = createEditingImagePool("00000000-0000-0000-0000-000000000000", () =>
      Promise.resolve(null)
    );
  let state = createRawEditorState(raw);
  const item = {
    semantic: summary.images[0],
    source: summary.sources[0],
    pool,
    valid: () => true,
  };
  state = state.update({
    effects: editingImagesEffect.of({ reset: true, items: [item] }),
  }).state;
  expect(state.field(editingImageField).shown.size).toBe(1);
  expect(
    state
      .facet(EditorView.decorations)
      .some((value) => value === state.field(editingImageField).shown)
  ).toBe(true);
  state
    .field(editingImageField)
    .shown.between(0, state.doc.length, (_from, _to, value) =>
      expect((value.spec as { block?: boolean }).block).toBe(false)
    );
  state = state.update({ selection: { anchor: item.semantic.from + 1 } }).state;
  expect(state.field(editingImageField).shown.size).toBe(0);
  expect(state.field(rawText)).toBe(raw);
  state = state.update({ selection: { anchor: 0 } }).state;
  expect(state.field(editingImageField).shown.size).toBe(1);
  state = state.update({ changes: { from: 0, insert: "x" } }).state;
  expect(state.field(editingImageField).shown.size).toBe(0);
  pool.dispose();
});

function presentationFixture() {
  let state = createRawEditorState(
      "before\n\n" + "![a](a.png)\n\n".repeat(200)
    ),
    effects = 0;
  const raw = state.field(rawText);
  const source = { identity: {}, assetEpoch: "1" };
  let busy = false;
  const mainBudget = createSharedEditingImageBudget();
  let reads = 0;
  let first: () => void = () => undefined;
  const firstDispatch = new Promise<void>((resolve) => {
    first = resolve;
  });
  const view = {
    get state() {
      return state;
    },
    get visibleRanges() {
      return [{ from: 0, to: state.doc.length }];
    },
    get viewport() {
      return { from: 0, to: state.doc.length };
    },
    composing: false,
    compositionStarted: false,
    plugin: () => presentation,
    dispatch(spec: TransactionSpec) {
      const transaction = state.update(spec);
      state = transaction.state;
      effects++;
      presentation.update({ docChanged: false } as ViewUpdate);
      if (effects === 1) first();
    },
  } as unknown as EditorView;
  setImageSummaryWorkerFactory(() => {
    const worker: ImageSummaryWorker = {
      onmessage: null,
      onerror: null,
      onmessageerror: null,
      terminate: () => undefined,
      postMessage: (request) =>
        queueMicrotask(() =>
          worker.onmessage?.({
            data: { ...request, summary: summarizeImages(request.text) },
          } as MessageEvent)
        ),
    };
    return worker;
  });
  const remove = registerEditingImages(
    view,
    {
      current: () =>
        busy
          ? null
          : {
              documentId: "d",
              revision: 1,
              doc: state.doc,
              rawText: raw,
              ...source,
              handle: "00000000-0000-0000-0000-000000000000",
            },
      mainBudget,
      transport: () => {
        reads++;
        return Promise.resolve(null);
      },
      failed: () => undefined,
    },
    () => () => undefined
  );
  const presentation = new EditingImages(view);
  return {
    view,
    source,
    setBusy: (value: boolean) => {
      busy = value;
    },
    mainBudget,
    firstDispatch,
    reads: () => reads,
    dispose: () => {
      remove();
      presentation.destroy();
      setImageSummaryWorkerFactory(undefined);
    },
  };
}

test("actual presentation class yields between dispatch batches (no DOM/layout claim)", async () => {
  const { view, firstDispatch, dispose } = presentationFixture();
  const size = () => view.state.field(editingImageField).base.size;
  try {
    await firstDispatch;
    const batch = size();
    expect(batch).toBeGreaterThan(0);
    expect(batch).toBeLessThan(200);
    for (let i = 0; i < 20; i++) await Promise.resolve();
    expect(size()).toBe(batch);
    for (let i = 0; i < 100 && size() < 200; i++)
      await new Promise((resolve) => setTimeout(resolve, 5));
    expect(size()).toBe(200);
  } finally {
    dispose();
  }
});

test("queued main images recheck asset, session and transient busy state before reading", async () => {
  const { view, source, setBusy, mainBudget, firstDispatch, reads, dispose } =
    presentationFixture();
  function item() {
    const first = view.state.field(editingImageField).base.iter();
    if (!first.value) throw Error("Expected an image decoration");
    return (first.value.spec as { widget: { item: EditingImageItem } }).widget
      .item;
  }
  try {
    await firstDispatch;
    for (const change of [{ assetEpoch: "2" }, { identity: {} }, null]) {
      let finish: () => void = () => undefined;
      const old = mainBudget.attachMain(
        "departed",
        () =>
          new Promise((resolve) => {
            finish = () => resolve(null);
          })
      );
      old.acquire("a.png", () => undefined);
      old.dispose();
      const before = item();
      const prior = reads();
      const queued = before.pool.acquire("a.png", () => undefined)!;
      expect(queued.getSnapshot().status).toBe("loading");
      if (change) Object.assign(source, change);
      else setBusy(true);
      finish();
      for (let i = 0; i < 10; i++) await Promise.resolve();
      expect(reads()).toBe(prior);
      expect(queued.getSnapshot().status).toBe("failed");
      setBusy(false);
      for (let i = 0; i < 200 && item().pool === before.pool; i++)
        await Bun.sleep(5);
      expect(item().valid()).toBe(true);
      expect(item().pool).not.toBe(before.pool);
      expect(queued.getSnapshot().status).toBe("released");
      const restored = item().pool.acquire("a.png", () => undefined)!;
      expect(reads()).toBe(prior + 1);
      await Bun.sleep(0);
      restored.release();
    }
  } finally {
    dispose();
    expect(mainBudget.diagnostics().routes).toBe(0);
  }
});

test("long-line protection binary-skips thousands of image records", () => {
  const raw = "![a](a.png)".repeat(2000),
    state = createRawEditorState(raw),
    summary = summarizeImages(raw);
  const work = [
    ...iterateImageCandidates(
      state,
      summary,
      [{ from: 0, to: state.doc.length }],
      new Set()
    ),
  ];
  expect(work.filter(Boolean)).toHaveLength(0);
  expect(work.length).toBeLessThan(4);
});

test("widget ignores late load/error from replaced images (DOM-event seam, not layout)", async () => {
  class Element extends EventTarget {
    children: Element[] = [];
    style: Record<string, string> = {};
    className = "";
    tabIndex = 0;
    textContent = "";
    alt = "";
    title = "";
    width = 0;
    height = 0;
    src = "";
    setAttribute(_name: string, _value: string) {
      void _name;
      void _value;
      return undefined;
    }
    removeAttribute(name: string) {
      if (name === "src") this.src = "";
    }
    append(child: Element) {
      this.children.push(child);
    }
    replaceChildren() {
      this.children = [];
    }
    get firstChild() {
      return this.children[0] ?? null;
    }
  }
  const oldDocument = Object.getOwnPropertyDescriptor(globalThis, "document"),
    oldObserver = Object.getOwnPropertyDescriptor(
      globalThis,
      "IntersectionObserver"
    );
  let observe: ((visible: boolean) => void) | undefined;
  class Observer {
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
      observe = (visible) => callback([{ isIntersecting: visible }]);
    }
    observe() {
      return undefined;
    }
    disconnect() {
      return undefined;
    }
  }
  Object.defineProperty(globalThis, "document", {
    configurable: true,
    value: { createElement: () => new Element() },
  });
  Object.defineProperty(globalThis, "IntersectionObserver", {
    configurable: true,
    value: Observer,
  });
  const pool = createEditingImagePool(
    "00000000-0000-0000-0000-000000000000",
    (request) =>
      Promise.resolve({
        protocolVersion: 1,
        requestId: request.requestId,
        ok: true,
        mime: "image/png",
        data: "AAAA",
        width: 1,
        height: 1,
        identity: "a".repeat(64),
      })
  );
  try {
    const raw = "before ![a](a.png)",
      summary = summarizeImages(raw),
      item = {
        semantic: summary.images[0],
        source: summary.sources[0],
        pool,
        valid: () => true,
      };
    const state = createRawEditorState(raw).update({
      effects: editingImagesEffect.of({ reset: true, items: [item] }),
    }).state;
    let widget: WidgetType | undefined;
    state
      .field(editingImageField)
      .shown.between(0, raw.length, (_from, _to, value) => {
        widget = (value.spec as { widget: WidgetType }).widget;
      });
    let measurements = 0;
    const view = {
      scrollDOM: {},
      requestMeasure: () => {
        measurements++;
      },
    } as unknown as EditorView;
    const root = widget!.toDOM(view) as unknown as Element;
    observe!(true);
    for (let i = 0; i < 8; i++) await Promise.resolve();
    const oldImage = root.firstChild;
    observe!(true);
    const newImage = root.firstChild;
    expect(newImage).not.toBe(oldImage);
    const before = measurements;
    oldImage.dispatchEvent(new Event("error"));
    oldImage.dispatchEvent(new Event("load"));
    expect(root.firstChild).toBe(newImage);
    expect(measurements).toBe(before);
    expect(pool.diagnostics().presentation).toBe(4);
    widget!.destroy(root as unknown as HTMLElement);
    newImage.dispatchEvent(new Event("error"));
    expect(pool.diagnostics().presentation).toBe(0);
  } finally {
    pool.dispose();
    if (oldDocument) Object.defineProperty(globalThis, "document", oldDocument);
    else Reflect.deleteProperty(globalThis, "document");
    if (oldObserver)
      Object.defineProperty(globalThis, "IntersectionObserver", oldObserver);
    else Reflect.deleteProperty(globalThis, "IntersectionObserver");
  }
});

test("selection inside adjacent image preserves its unselected neighbor", () => {
  const raw = "![a](a.png)![b](b.png) end",
    summary = summarizeImages(raw),
    pool = createEditingImagePool("00000000-0000-0000-0000-000000000000", () =>
      Promise.resolve(null)
    );
  let state = createRawEditorState(raw).update({
    selection: { anchor: raw.length },
  }).state;
  state = state.update({
    effects: editingImagesEffect.of({
      reset: true,
      items: summary.images.map((semantic) => ({
        semantic,
        source: summary.sources[semantic.source],
        pool,
        valid: () => true,
      })),
    }),
  }).state;
  expect(state.field(editingImageField).shown.size).toBe(2);
  state = state.update({ selection: { anchor: 5 } }).state;
  const shown: number[] = [];
  state.field(editingImageField).shown.between(0, raw.length, (from) => {
    shown.push(from);
  });
  expect(shown).toEqual([summary.images[1].from]);
  pool.dispose();
});
test("current range lookup rejects mismatched image and does not return known candidates", () => {
  const raw = "![a](a.png)\n\n![b](b.png)",
    state = createRawEditorState(raw),
    summary = summarizeImages(raw);
  expect(
    currentImageCandidates(state, summary, [{ from: 0, to: 10 }], new Set())
  ).toEqual([summary.images[0]]);
  expect(
    currentImageCandidates(
      state,
      summary,
      [{ from: 0, to: state.doc.length }],
      new Set(summary.images.map((i) => i.from))
    )
  ).toEqual([]);
  const wrong = {
    ...summary,
    images: [{ ...summary.images[0], to: summary.images[0].to - 1 }],
  };
  expect(
    currentImageCandidates(
      state,
      wrong,
      [{ from: 0, to: state.doc.length }],
      new Set()
    )
  ).toEqual([]);
});
