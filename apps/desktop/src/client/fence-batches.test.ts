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
    fail
  );
  expect(loads).toEqual([]);
  a.run(["1"], ["json"], live, fail);
  expect(loads).toEqual(["json"]);
  b.run(["2", "3"], ["javascript", "json"], live, fail);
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
