import assert from "node:assert/strict";

import { parser as json } from "@lezer/json";

import { createFenceModules } from "../src/client/fence-batches";
import { fenceParser } from "../src/client/fence-grammar";
import {
  FENCE_LIMIT,
  readFenceSpans,
  type FenceModule,
} from "../src/client/fence-protocol";
import { encodeFenceSpans } from "../src/client/fence-spans";
import type { FenceWorker } from "../src/client/fence-worker-client";

const js = "javascript";
const grammars = [js, "json"] as const;
const { single, total } = FENCE_LIMIT;

function input(view: number, scenario: Scenario) {
  // In the skewed case the first JSON and second script request each
  // consume all but one unit of their own view's budget.
  const prefix = " ".repeat(view);
  const script = (n: number) =>
    (prefix + "1+".repeat(single)).slice(0, n).replace(/\+$/, " ");
  const data = (n: number) =>
    (prefix + "[" + "1,".repeat(Math.floor((n - view - 3) / 2)) + "1]").padEnd(
      n
    );
  const scripts = [script(single)];
  const values = [data(single)];
  if (scenario === "skew" || scenario === "separate") {
    const reserved = scenario === "skew" ? 1 : 0;
    if (view === 0) {
      scripts.length = 0;
      if (reserved) scripts.push("0");
      values.push(data(single - reserved));
    } else if (view === 1) {
      values.length = 0;
      if (reserved) values.push("0");
      scripts.push(script(single - reserved));
    }
  }
  const texts = [...scripts, ...values];
  const languages: FenceModule[] = texts.map((_, i) =>
    i < scripts.length ? js : "json"
  );
  assert.equal(texts.join("").length, total);
  const expected = encodeFenceSpans(texts, (i) =>
    languages[i] === js ? fenceParser(js) : json
  );
  assert.ok(expected.every((row) => row?.length));
  return { texts, languages, expected };
}

interface Pending {
  units: number;
  reply: Promise<{ bytes: number; deliver(): void }>;
}

// Capture genuine messages at the client boundary. "In flight" ends at
// delivery or cancellation, not at the end of parsing in the worker.
function observe() {
  const current = new Map<FenceModule, Pending>();
  const closing: Promise<void>[] = [];
  const stats = {
    sent: 0,
    delivered: 0,
    cancelled: 0,
    created: 0,
    terminated: 0,
    closed: 0,
    peakRequests: 0,
    peakUnits: 0,
    peakReplyBytes: 0,
  };
  function open(id: FenceModule) {
    const worker = new Worker(
      new URL(
        id === js
          ? "../src/client/fence-parser.worker.ts"
          : "../src/client/json-fence.worker.ts",
        import.meta.url
      )
    );
    stats.created++;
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
        assert.ok(!current.has(id));
        const deliver = bridge.onmessage!;
        const units = request.texts.join("").length;
        const reply: Pending["reply"] = new Promise((resolve, reject) => {
          worker.onerror = worker.onmessageerror = () =>
            reject(new Error("Worker error"));
          worker.onmessage = (event) => {
            const result = readFenceSpans(
              event.data,
              request.id,
              request.texts
            );
            if (!result || result.result.failures)
              return reject(new Error("Invalid reply"));
            const bytes = result.rows.reduce(
              (n, row) => n + (row?.byteLength ?? 0),
              0
            );
            resolve({ bytes, deliver: () => deliver(event) });
          };
        });
        current.set(id, { units, reply });
        stats.sent++;
        stats.peakRequests = Math.max(stats.peakRequests, current.size);
        const pendingUnits = [...current.values()].reduce(
          (n, p) => n + p.units,
          0
        );
        stats.peakUnits = Math.max(stats.peakUnits, pendingUnits);
        worker.postMessage(request);
      },
      terminate() {
        if (current.delete(id)) stats.cancelled++;
        stats.terminated++;
        worker.terminate();
      },
    };
    return bridge;
  }
  async function sample() {
    const pending = [...current.values()];
    const replies = await Promise.all(pending.map((p) => p.reply));
    assert.equal(current.size, pending.length);
    pending.forEach((job, i) => assert.equal([...current.values()][i], job));
    const bytes = replies.reduce((n, r) => n + r.bytes, 0);
    stats.peakReplyBytes = Math.max(stats.peakReplyBytes, bytes);
  }
  async function release(id: FenceModule) {
    const job = current.get(id);
    assert.ok(job);
    const reply = await job.reply;
    assert.equal(current.get(id), job);
    current.delete(id);
    stats.delivered++;
    reply.deliver();
    await sample();
  }
  return { open, current, stats, sample, release, closing };
}

type Scenario =
  | "balanced"
  | "skew"
  | "separate"
  | "focus"
  | "running"
  | "queued"
  | "deferred"
  | "partial"
  | "split";

async function run(scenario: Scenario) {
  const { open, current, stats, sample, release, closing } = observe();
  const create = createFenceModules((id) => Promise.resolve(() => open(id)), {
    waitingPerModule: 1,
  });
  const views = [0, 1, 2].map(() => create(() => true));
  const published = { javascript: [] as number[], json: [] as number[] };
  const completed = new Set<number>();
  const cancelled = new Set<number>();
  const received = views.map(() => new Set<FenceModule>());
  function close(i: number) {
    cancelled.add(i);
    views[i].deactivate();
    views[i].cancel();
  }
  try {
    if (scenario === "focus") views[2].activate();
    views.forEach((view, i) => {
      const { texts, languages, expected } = input(i, scenario);
      view.run(
        texts,
        languages,
        () => true,
        (rows, waiting) => {
          assert.ok(!cancelled.has(i) && !completed.has(i));
          const before = received[i].size;
          for (const [j, id] of languages.entries()) {
            if (waiting.has(id)) {
              assert.equal(rows[j], null);
              assert.ok(!received[i].has(id));
            } else {
              assert.deepEqual(rows[j], expected[j]);
              if (!received[i].has(id)) published[id].push(i);
              received[i].add(id);
            }
          }
          assert.equal(received[i].size, before + 1);
          if (!waiting.size) completed.add(i);
        },
        { document: view, positions: texts.map((_, j) => j * (single + 16)) }
      );
    });
    await Promise.resolve();
    await sample();
    assert.equal(current.size, 2);
    if (scenario === "separate") {
      assert.ok(views.every((view) => !view.hasDeferred()));
    } else {
      assert.ok(views[scenario === "focus" ? 1 : 2].hasDeferred());
    }

    // Keep A's JSON outstanding while B starts its script. Cancellation
    // can now hit two distinct owners, even with one request per module.
    if (["partial", "split", "skew"].includes(scenario)) await release(js);
    const victims: Partial<Record<Scenario, number>> = {
      running: 0,
      queued: 1,
      deferred: 2,
      partial: 0,
      split: 1,
    };
    const victim = victims[scenario];
    if (victim !== undefined) {
      const previous = [...current.values()];
      close(victim);
      await sample();
      const late = previous.filter(
        (job) => ![...current.values()].includes(job)
      );
      assert.equal(
        late.length,
        scenario === "running"
          ? 2
          : scenario === "partial" || scenario === "split"
            ? 1
            : 0
      );
      const before = stats.sent;
      for (const job of late) (await job.reply).deliver();
      assert.equal(stats.sent, before);
    }
    while (current.size) {
      for (const id of grammars) if (current.has(id)) await release(id);
    }
    const order = scenario === "focus" ? [0, 2, 1] : [0, 1, 2];
    const remaining = order.filter((i) => i !== victim);
    assert.deepEqual(completed, new Set(remaining));
    assert.deepEqual(
      published.json,
      scenario === "separate" ? [0, 2] : remaining
    );
    assert.deepEqual(
      published.javascript,
      scenario === "separate"
        ? [1, 2]
        : scenario === "partial"
          ? order
          : remaining
    );
    assert.equal(stats.sent, stats.delivered + stats.cancelled);
    assert.equal(
      stats.delivered,
      published.javascript.length + published.json.length
    );
    assert.equal(stats.peakRequests, 2);
    assert.equal(
      stats.peakUnits,
      scenario === "separate"
        ? 2 * total
        : scenario === "skew"
          ? 2 * (total - 1)
          : total
    );
    assert.equal(stats.created, 2 + stats.cancelled);
  } finally {
    views.forEach((_, i) => {
      if (!cancelled.has(i)) close(i);
    });
    await Promise.all(closing);
  }
  assert.equal(stats.created, stats.terminated);
  assert.equal(stats.created, stats.closed);
  console.info(
    JSON.stringify({ scenario, ...stats, completed: completed.size })
  );
}

const guard = setTimeout(() => {
  console.error("Timed out waiting for Worker messages or close events");
  process.exit(1);
}, 30000);
try {
  for (const scenario of [
    "balanced",
    "skew",
    "separate",
    "focus",
    "running",
    "queued",
    "deferred",
    "partial",
    "split",
  ] as const)
    await run(scenario);
} finally {
  clearTimeout(guard);
}
