import { expect, test } from "bun:test";

import { classHighlighter, highlightTree } from "@lezer/highlight";
import { parser } from "@lezer/json";

import { createFenceModules } from "./fence-batches";
import { FENCE_STYLES, readFenceSpans } from "./fence-protocol";
import type { FenceWorker } from "./fence-worker-client";

test("local JSON worker matches Lezer offsets, including incomplete and deeply nested JSON", async () => {
  const worker = new Worker(new URL("./json-fence.worker.ts", import.meta.url));
  try {
    const texts = [
      '{"中文":"🙂",\r\n"array":[1.25e-2,true,false,null]}',
      '{"unfinished": [3,',
      "[".repeat(1023) + "0" + "]".repeat(1023),
    ];
    const payload = await new Promise<unknown>((resolve, reject) => {
      worker.onerror = reject;
      worker.onmessage = (e) => resolve(e.data);
      worker.postMessage({ id: 3, texts, languages: texts.map(() => "json") });
    });
    const checked = readFenceSpans(payload, 3, texts)!;
    expect(checked.result.blocks).toBe(texts.length);
    for (const [i, text] of texts.entries()) {
      const expected: number[] = [];
      highlightTree(parser.parse(text), classHighlighter, (a, b, style) => {
        expected.push(
          a,
          b,
          FENCE_STYLES.findIndex((s) => s === style)
        );
      });
      expect(checked.rows[i]).toEqual(new Uint16Array(expected));
    }
  } finally {
    worker.terminate();
  }
});

test("pending JSON import is shared without retaining stale views or delaying JS", async () => {
  const pending = Promise.withResolvers<() => FenceWorker>();
  const loads: string[] = [];
  const requests: string[] = [];
  const stopped: string[] = [];
  const factory = (id: string) => (): FenceWorker => ({
    onmessage: null,
    onerror: null,
    onmessageerror: null,
    postMessage({ texts }) {
      requests.push(id + ":" + texts.join(","));
    },
    terminate() {
      stopped.push(id);
    },
  });
  const createView = createFenceModules((id) => {
    loads.push(id);
    return id === "json" ? pending.promise : Promise.resolve(factory(id));
  });
  const a = createView(),
    b = createView();
  const live = () => true,
    fail = () => {
      throw new Error("unexpected paint");
    };
  a.run(
    ["1".repeat(2048), "2".repeat(2048), "3"],
    ["json", "javascript", "json"],
    live,
    fail,
    { document: a, positions: [0, 1, 2] }
  );
  expect(loads).toEqual([]);
  a.run(["1"], ["json"], live, fail, { document: a, positions: [0] });
  expect(loads).toEqual(["json"]);
  b.run(["2", "3"], ["javascript", "json"], live, fail, {
    document: b,
    positions: [0, 1],
  });
  a.cancel();
  await Promise.resolve();
  expect(requests).toEqual(["javascript:2"]);
  pending.resolve(factory("json"));
  await pending.promise;
  expect(loads).toEqual(["json", "javascript"]);
  expect(requests).toEqual(["javascript:2", "json:3"]);
  b.cancel();
  expect(stopped).toEqual(["javascript", "json"]);
});

test("module failures stop per document, a successful load elsewhere allows recovery", async () => {
  let loads = 0;
  const sent: string[] = [];
  const create = createFenceModules((language) => {
    if (language === "json" && ++loads <= 3)
      return Promise.reject(new Error("missing"));
    return Promise.resolve((): FenceWorker => ({
      onmessage: null,
      onerror: null,
      onmessageerror: null,
      terminate() {
        return;
      },
      postMessage({ texts }) {
        sent.push(...texts);
      },
    }));
  });
  const document = {};
  const first = create(),
    second = create();
  for (let i = 0; i < 8; i++) {
    first.run(
      ["1"],
      ["json"],
      () => true,
      () => undefined,
      { document, positions: [i] }
    );
    second.run(
      ["1"],
      ["json"],
      () => true,
      () => undefined,
      { document, positions: [i] }
    );
    await Promise.resolve();
    expect(first.needsRetry([true])).toBe(i < 2);
  }
  expect(loads).toBe(3);
  const other = create();
  other.run(
    ["2"],
    ["json"],
    () => true,
    () => undefined,
    { document: {}, positions: [0] }
  );
  await Promise.resolve();
  first.run(
    ["1"],
    ["json"],
    () => true,
    () => undefined,
    { document, positions: [0] }
  );
  expect(sent).toEqual(["2", "1"]);
  first.cancel();
  other.cancel();
});

test("worker and protocol failures stop after three attempts, cancellation and late replies do not count", async () => {
  for (const cause of ["start", "send", "error", "invalid"]) {
    let starts = 0;
    const failures: (() => void)[] = [];
    let cancel = true;
    const create = createFenceModules(() =>
      Promise.resolve(() => {
        starts++;
        if (!cancel && cause === "start") throw new Error("start");
        const worker: FenceWorker = {
          onmessage: null,
          onerror: null,
          onmessageerror: null,
          terminate() {
            return;
          },
          postMessage() {
            if (!cancel && cause === "send") throw new Error("send");
            const error = this.onerror!,
              reply = this.onmessage!;
            failures.push(() =>
              cause === "invalid"
                ? reply(new MessageEvent("message", { data: {} }))
                : error({} as ErrorEvent)
            );
          },
        };
        return worker;
      })
    );
    const task = { document: {}, positions: [14] };
    const run = (v: ReturnType<typeof create>) =>
      v.run(
        ["1"],
        ["json"],
        () => true,
        () => {
          throw new Error("unexpected paint");
        },
        task
      );
    const view = create();
    run(view);
    await Promise.resolve();
    view.cancel();
    failures.shift()!();
    cancel = false;
    for (let i = 0; i < 8; i++) {
      run(view);
      failures.shift()?.();
      expect(view.needsRetry()).toBe(i < 2);
    }
    view.cancel();
    run(create());
    expect(starts).toBe(4);
  }
});

test("unattributed failures isolate same-module neighbours and retry counts across stages", async () => {
  for (const first of ["11", "22"]) {
    const sent: string[][] = [];
    let attempts = 0;
    const view = createFenceModules(() =>
      Promise.resolve((): FenceWorker => ({
        onmessage: null,
        onerror: null,
        onmessageerror: null,
        terminate() {
          return;
        },
        postMessage({ id, texts }) {
          sent.push(texts);
          if (texts.includes("22") && ++attempts <= 3)
            return this.onerror!({} as ErrorEvent);
          this.onmessage!(
            new MessageEvent("message", {
              data: {
                id,
                ms: 1,
                rows: texts.map((t) =>
                  t === "22" ? null : new Uint16Array([0, 2, 0])
                ),
              },
            })
          );
        },
      }))
    )();
    const document = {};
    const texts = first === "11" ? ["11", "22"] : ["22", "11"];
    const ok = texts.indexOf("11");
    let painted = false;
    for (let i = 0; i < 10; i++) {
      view.run(
        texts,
        ["javascript", "typescript"],
        () => true,
        (rows, waiting) => {
          if (waiting.size) expect(view.needsRetry([true, true])).toBe(false);
          if (rows[ok]) painted = true;
        },
        {
          document,
          positions: [0, 1],
          completed: texts.map((t) => t === "11" && painted),
        }
      );
      await Promise.resolve();
      expect(view.needsRetry()).toBe(i < 5);
    }
    expect(painted).toBe(true);
    expect(sent).toEqual([
      texts,
      ...texts.map((t) => [t]),
      ...Array.from({ length: 4 }, () => ["22"]),
    ]);
    view.cancel();
  }
});
