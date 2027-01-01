import assert from "node:assert/strict";

import { parser as json } from "@lezer/json";

import { createFenceModules } from "../src/client/fence-batches";
import { fenceParser } from "../src/client/fence-grammar";
import { encodeFenceSpans } from "../src/client/fence-spans";
import type { FenceWorker } from "../src/client/fence-worker-client";

type Mode = "parallel" | "serial" | "serial-await-close" | "cancel-after-send";

// Real Bun Workers and the application scheduler, with controlled delivery.
// The peak counts constructed Workers without a close event, not OS threads.
async function observe(count: number, mode: Mode) {
  const stats = {
    loads: 0,
    started: 0,
    sent: 0,
    peak: 0,
    stops: 0,
    closed: 0,
    published: 0,
    late: 0,
  };
  const closing: Promise<void>[] = [];
  const deliveries: Promise<() => void>[] = [];
  const create = createFenceModules((module) => {
    stats.loads++;
    return Promise.resolve(() => {
      const worker = new Worker(
        new URL(
          module === "json"
            ? "../src/client/json-fence.worker.ts"
            : "../src/client/fence-parser.worker.ts",
          import.meta.url
        )
      );
      stats.started++;
      stats.peak = Math.max(stats.peak, stats.started - stats.closed);
      closing.push(
        new Promise<void>((resolve) => {
          worker.addEventListener(
            "close",
            () => {
              stats.closed++;
              resolve();
            },
            { once: true }
          );
        })
      );
      const bridge: FenceWorker = {
        onmessage: null,
        onerror: null,
        onmessageerror: null,
        postMessage(request) {
          stats.sent++;
          if (mode === "cancel-after-send") {
            worker.onmessage = bridge.onmessage;
            worker.onerror = bridge.onerror;
            worker.postMessage(request);
            return;
          }
          // Save the actual listener and Worker event, then deliver even
          // if the view cancels and clears the listener in the meantime.
          const deliver = bridge.onmessage!;
          deliveries.push(
            new Promise<() => void>((resolve, reject) => {
              worker.onmessage = (event) => resolve(() => deliver(event));
              worker.onerror = (event) =>
                reject(
                  new Error(
                    `${module} Worker failed: ${event.message?.slice(-200)}`
                  )
                );
              worker.onmessageerror = () =>
                reject(new Error("Worker message failed"));
            })
          );
          worker.postMessage(request);
        },
        terminate() {
          stats.stops++;
          worker.terminate();
        },
      };
      return bridge;
    });
  });
  const views = new Set<ReturnType<typeof create>>();
  const round = async (first: number, size: number) => {
    const batch = Array.from({ length: size }, (_, i) => {
      const view = create();
      views.add(view);
      const offset = " ".repeat(first + i);
      const texts = [offset + '{"中文":22}', offset + "const x=33;"];
      const expected = encodeFenceSpans(texts, (j) =>
        j === 0 ? json : fenceParser("javascript")
      );
      assert.ok(expected.every((row) => row?.length));
      const results: unknown[] = [];
      view.run(
        texts,
        ["json", "javascript"],
        () => true,
        (rows, waiting) => {
          stats.published++;
          results.push({ rows, waiting: [...waiting] });
        },
        { document: {}, positions: [0, 32] }
      );
      return { view, expected, results };
    });
    await Promise.resolve();
    if (mode === "cancel-after-send") {
      assert.equal(stats.sent, 2 * (first + size));
      for (const { view } of batch) {
        view.cancel();
        views.delete(view);
      }
      return;
    }
    assert.equal(deliveries.length, 2 * size);
    const replies = await Promise.all(deliveries.splice(0));
    for (let i = 1; i < size; i += 2) {
      batch[i].view.cancel();
      stats.late += 2;
    }
    for (const reply of replies.reverse()) reply();
    for (const [i, { view, expected, results }] of batch.entries()) {
      assert.deepEqual(
        results,
        i % 2
          ? []
          : [
              { rows: [null, expected[1]], waiting: ["json"] },
              { rows: expected, waiting: [] },
            ]
      );
      view.cancel();
      views.delete(view);
    }
    if (mode === "serial-await-close") await Promise.all(closing.splice(0));
  };
  try {
    if (mode !== "parallel") {
      for (let i = 0; i < count; i++) await round(i, 1);
    } else await round(0, count);
    await Promise.all(closing);
    assert.equal(stats.closed, stats.started);
    assert.equal(stats.loads, 2);
    assert.equal(stats.started, 2 * count);
    assert.equal(stats.sent, stats.started);
    assert.equal(stats.stops, stats.started);
    if (mode === "cancel-after-send") assert.equal(stats.published, 0);
    else assert.equal(stats.published + stats.late, stats.sent);
    console.info(
      JSON.stringify({
        mode,
        count,
        ...stats,
      })
    );
  } finally {
    for (const view of views) view.cancel();
  }
}

// Fail a stalled harness instead of losing pending close events on exit.
const guard = setTimeout(() => {
  console.error("Timed out waiting for Worker replies or close events");
  process.exit(1);
}, 30000);
try {
  for (const count of [1, 2, 5, 10]) await observe(count, "parallel");
  await observe(10, "serial-await-close");
  await observe(10, "serial");
  await observe(10, "cancel-after-send");
} finally {
  clearTimeout(guard);
}
