import assert from "node:assert/strict";

import { parser as json } from "@lezer/json";

import { fenceParser } from "../src/client/fence-grammar";
import type { FenceModule, FenceRows } from "../src/client/fence-protocol";
import { encodeFenceSpans } from "../src/client/fence-spans";
import {
  createFenceWorkerClient,
  type FenceWorker,
} from "../src/client/fence-worker-client";

interface Job {
  view: number;
  text: string;
  valid(): boolean;
  publish(rows: FenceRows | null): void;
}

// Experiment only. One client per grammar, shared by a window's views.
// The client timeout starts at dispatch, never while a job is queued.
function lane(
  grammar: FenceModule,
  factory: () => FenceWorker,
  active: () => number,
  capacity: number
) {
  const client = createFenceWorkerClient(factory);
  const pending = new Map<number, Job>();
  let running: Job | undefined;
  function pump() {
    while (!running && pending.size) {
      const job = pending.get(active()) ?? pending.values().next().value!;
      pending.delete(job.view);
      if (!job.valid()) continue;
      running = job;
      function finish(rows: FenceRows | null) {
        if (running !== job) return;
        running = undefined;
        if (job.valid()) job.publish(rows);
        pump();
      }
      client.run(
        [job.text],
        (_, rows) => finish(rows),
        [grammar],
        () => finish(null)
      );
    }
  }
  function drop(view: number) {
    pending.delete(view);
    if (running?.view === view) {
      running = undefined;
      client.cancel(true);
    }
  }
  return {
    submit(job: Job) {
      if (!job.valid()) return false;
      drop(job.view);
      for (const [view, entry] of pending)
        if (!entry.valid()) pending.delete(view);
      if (running && pending.size >= capacity) {
        if (job.view !== active()) return false;
        // Refuse the oldest waiting background job, never the running one.
        pending.delete(pending.keys().next().value!);
      }
      pending.set(job.view, job);
      pump();
      return true;
    },
    cancel(view: number) {
      drop(view);
      pump();
    },
    dispose() {
      pending.clear();
      running = undefined;
      client.cancel(true);
    },
    waiting: () => pending.size,
    busy: () => !!running,
  };
}

// Hold real Worker events so cancellation, priority and faults are repeatable.
function probe(capacity: number) {
  const stats = {
    started: 0,
    peak: 0,
    sent: 0,
    stops: 0,
    closed: 0,
    published: 0,
    failed: 0,
  };
  const closing: Promise<void>[] = [];
  const events: Promise<(malformed?: boolean) => void>[] = [];
  function factory(grammar: FenceModule) {
    const worker = new Worker(
      new URL(
        grammar === "json"
          ? "../src/client/json-fence.worker.ts"
          : "../src/client/fence-parser.worker.ts",
        import.meta.url
      )
    );
    stats.started++;
    stats.peak = Math.max(stats.peak, stats.started - stats.closed);
    closing.push(
      new Promise<void>((resolve) =>
        worker.addEventListener(
          "close",
          () => {
            stats.closed++;
            resolve();
          },
          { once: true }
        )
      )
    );
    const bridge: FenceWorker = {
      onmessage: null,
      onerror: null,
      onmessageerror: null,
      postMessage(request) {
        stats.sent++;
        const deliver = bridge.onmessage!;
        events.push(
          new Promise((resolve, reject) => {
            worker.onmessage = (event) =>
              resolve((malformed) =>
                deliver(
                  malformed
                    ? new MessageEvent("message", { data: null })
                    : event
                )
              );
            worker.onerror = () => reject(new Error("Worker failed"));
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
  }
  let active = 0;
  const queues = (["json", "javascript"] as const).map((grammar) =>
    lane(
      grammar,
      () => factory(grammar),
      () => active,
      capacity
    )
  );
  const delivered: number[][] = [[], []];
  function submit(
    view: number,
    revision = view,
    valid = () => true,
    fail = false
  ) {
    const offset = " ".repeat(revision);
    const texts = [offset + '{"中文":22}', offset + "const x=33;"];
    const expected = encodeFenceSpans(texts, (j) =>
      j === 0 ? json : fenceParser("javascript")
    );
    assert.ok(expected.every((row) => row?.length));
    const accepted = queues.map((queue, i) =>
      queue.submit({
        view,
        text: texts[i],
        valid,
        publish(rows) {
          assert.deepEqual(rows, fail ? null : [expected[i]]);
          delivered[i].push(revision);
          if (rows) stats.published++;
          else stats.failed++;
        },
      })
    );
    return accepted;
  }
  function take(count: number) {
    assert.equal(events.length, count);
    return Promise.all(events.splice(0));
  }
  async function replies() {
    const pair = await take(2);
    return (malformed = false) => {
      for (const reply of pair.reverse()) reply(malformed);
    };
  }
  return {
    stats,
    queues,
    submit,
    delivered,
    replies,
    take,
    focus(view: number) {
      active = view;
    },
    cancel(view: number) {
      for (const queue of queues) queue.cancel(view);
    },
    async close() {
      for (const queue of queues) queue.dispose();
      await Promise.all(closing);
      assert.equal(stats.started, stats.stops);
      assert.equal(stats.started, stats.closed);
      assert.equal(events.length, 0);
      for (const queue of queues) assert.ok(!queue.busy() && !queue.waiting());
    },
  };
}

async function compare(count: number, cancelOdd: boolean) {
  const p = probe(9);
  try {
    for (let i = 0; i < count; i++) assert.deepEqual(p.submit(i), [true, true]);
    assert.equal(p.stats.sent, 2);
    for (const q of p.queues) assert.equal(q.waiting(), count - 1);
    if (cancelOdd) for (let i = 1; i < count; i += 2) p.cancel(i);
    const order = Array.from({ length: count }, (_, i) => i).filter(
      (i) => !cancelOdd || i % 2 === 0
    );
    for (const view of order) {
      (await p.replies())();
      for (const rows of p.delivered) assert.equal(rows[rows.length - 1], view);
    }
    assert.deepEqual(p.delivered, [order, order]);
    assert.equal(p.stats.sent, 2 * order.length);
    assert.equal(p.stats.started, 2);
  } finally {
    await p.close();
  }
  console.info(JSON.stringify({ count, cancelOdd, ...p.stats }));
}

// Let JavaScript finish a second document while JSON still holds the first.
async function independent() {
  const p = probe(2);
  try {
    p.submit(0);
    p.submit(1);
    p.submit(2);
    const [jsonFirst, scriptFirst] = await p.take(2);
    scriptFirst();
    p.focus(2);
    const [scriptSecond] = await p.take(1);
    scriptSecond();
    const [scriptThird] = await p.take(1);
    scriptThird();
    assert.deepEqual(p.delivered, [[], [0, 1, 2]]);
    jsonFirst();
    const [jsonActive] = await p.take(1);
    jsonActive();
    const [jsonBackground] = await p.take(1);
    jsonBackground();
    assert.deepEqual(p.delivered, [
      [0, 2, 1],
      [0, 1, 2],
    ]);
    assert.equal(p.stats.started, 2);
  } finally {
    await p.close();
  }
  console.info(JSON.stringify({ mode: "independent", ...p.stats }));
}

// A busy JSON queue must not veto a script submission.
async function partial(cancel: boolean) {
  const p = probe(2);
  try {
    for (let i = 0; i < 3; i++) assert.deepEqual(p.submit(i), [true, true]);
    const [jsonFirst, scriptFirst] = await p.take(2);
    scriptFirst();
    assert.deepEqual(p.submit(3), [false, true]);
    if (cancel) p.cancel(3);
    jsonFirst();
    (await p.replies())();
    (await p.replies())();
    if (!cancel) {
      const [last] = await p.take(1);
      last();
    }
    assert.deepEqual(p.delivered, [
      [0, 1, 2],
      cancel ? [0, 1, 2] : [0, 1, 2, 3],
    ]);
    assert.equal(p.stats.sent, cancel ? 6 : 7);
  } finally {
    await p.close();
  }
  console.info(JSON.stringify({ mode: "partial", cancel, ...p.stats }));
}

async function boundaries() {
  const p = probe(2);
  try {
    p.submit(0);
    p.submit(1);
    p.submit(2);
    assert.deepEqual(p.submit(3), [false, false]);
    p.focus(3);
    assert.deepEqual(p.submit(3), [true, true]);
    assert.deepEqual(p.submit(2, 12), [true, true]);
    p.focus(2);
    assert.ok(p.queues.every((q) => q.waiting() === 2));
    (await p.replies())();
    (await p.replies())();
    (await p.replies())();
    assert.deepEqual(p.delivered, [
      [0, 12, 3],
      [0, 12, 3],
    ]);
    let live = true;
    p.submit(4, 4, () => live);
    p.submit(5, 5, () => live);
    p.submit(6);
    live = false;
    (await p.replies())();
    const late = await p.replies();
    p.submit(7, 7, () => true, true);
    p.cancel(6);
    late();
    p.submit(8);
    (await p.replies())(true);
    (await p.replies())();
    assert.equal(p.stats.sent, 14);
    assert.equal(p.stats.failed, 2);
    assert.deepEqual(p.delivered, [
      [0, 12, 3, 7, 8],
      [0, 12, 3, 7, 8],
    ]);
  } finally {
    await p.close();
  }
  console.info(JSON.stringify({ mode: "boundaries", ...p.stats }));
}

const guard = setTimeout(() => {
  console.error("Timed out waiting for Worker replies or close events");
  process.exit(1);
}, 30000);
try {
  for (const count of [1, 2, 5, 10]) {
    await compare(count, false);
    if (count > 1) await compare(count, true);
  }
  await independent();
  await partial(false);
  await partial(true);
  await boundaries();
} finally {
  clearTimeout(guard);
}
