import assert from "node:assert/strict";
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import { createDocumentService } from "../../apps/desktop/src/bun/documents";
import { createImageReader } from "../../apps/desktop/src/bun/documents/local-images";
import type { EditingImageLease } from "../../apps/desktop/src/client/editing-image-pool";
import {
  type LocalImageRequest,
  MAX_IMAGE_BYTES,
  MAX_IMAGE_CACHE_BYTES,
} from "../../apps/desktop/src/shared/local-images";

import { sharedImages } from "./shared";

const resources = join(dirname(process.execPath), "../Resources");
const version: unknown = JSON.parse(
  await readFile(join(resources, "version.json"), "utf8")
);
assert(
  version &&
    typeof version === "object" &&
    "version" in version &&
    "hash" in version
);
const root = await mkdtemp(join(tmpdir(), "agentic-f039e-"));
const icon = (name: string) =>
  join(
    import.meta.dir,
    "../../apps/desktop/icon.iconset",
    "icon_" + name + ".png"
  );
let pick = "";
const service = createDocumentService({
  pickFile: () => Promise.resolve(pick),
  imageReader: createImageReader({
    createWorker: () =>
      new Worker(join(resources, "app/native/image-worker.js")),
  }),
});

async function open(name: string, size: string) {
  const folder = join(root, name);
  await mkdir(folder);
  pick = join(folder, "doc.md");
  await writeFile(pick, "# Test\n\n![one](a.png) ![two](%61.png)\n");
  await copyFile(icon(size), join(folder, "a.png"));
  const response = await service.select({
    protocolVersion: 1,
    requestId: crypto.randomUUID(),
  });
  assert(response.ok && response.snapshot);
  return response.snapshot.handle;
}

type Scope = ReturnType<ReturnType<typeof sharedImages>["attach"]>;
function acquire(
  scope: Scope,
  ref = "a.png",
  notify: () => void = () => undefined
) {
  const lease = scope.acquire(ref, notify);
  assert(lease);
  return lease;
}
function ready(lease: EditingImageLease) {
  const state = lease.getSnapshot();
  assert(state.status === "ready");
  return state.result;
}
const flush = () => Bun.sleep(0);

async function measure() {
  const first = await open("first", "512x512@2x");
  const second = await open("second", "512x512");
  const tiny = await open("tiny", "16x16");
  const reads: string[] = [];
  const pending: (() => Promise<void>)[] = [];
  function transport(request: LocalImageRequest) {
    const name =
      request.handle === first
        ? "A"
        : request.handle === second
          ? "B"
          : request.handle === tiny
            ? "T"
            : null;
    assert(name);
    reads.push(name);
    const result = service.readLocalImage(request);
    return new Promise<unknown>((resolve) => {
      pending.push(async () => {
        const response = await result;
        assert(response.ok);
        resolve(response);
      });
    });
  }
  // Hold only the short-release timer for the two reproducible burst runs.
  // The changed-file case below exercises the actual timer.
  const timers = new Set<() => void>();
  const shared = sharedImages(transport, (run) => {
    timers.add(run);
    return () => timers.delete(run);
  });
  function usage() {
    const state = shared.diagnostics();
    assert.equal(state.routes, state.entries);
    assert.equal(pending.length, Number(state.running));
    assert.equal(
      state.inflight,
      state.running ? Math.ceil(MAX_IMAGE_BYTES / 3) * 8 : 0
    );
    const total = state.retained + state.presentation;
    assert(
      total <= MAX_IMAGE_CACHE_BYTES &&
        state.retained >= 0 &&
        state.presentation >= 0
    );
    return total;
  }
  async function deliver(expected: string) {
    usage();
    assert.equal(reads[reads.length - 1], expected);
    const job = pending.shift();
    assert(job);
    await job();
    await flush();
    return usage();
  }
  async function empty() {
    await flush();
    assert.equal(timers.size, 0);
    assert.deepEqual(shared.diagnostics(), {
      entries: 0,
      routes: 0,
      retained: 0,
      presentation: 0,
      running: false,
      inflight: 0,
    });
    assert.equal(usage(), 0);
    return reads.splice(0).join("");
  }
  function four(scope: Scope) {
    return ["a.png", "%61.png", "a.png", "a.png"].map((ref) =>
      acquire(scope, ref)
    );
  }

  const a = shared.attach(first),
    b = shared.attach(second);
  assert.equal(
    b.acquire("https://invalid/", () => undefined),
    null
  );
  const large = four(a);
  const events: string[] = [];
  const small = acquire(b, "a.png", () => {
    events.push(small.getSnapshot().status);
  });
  const full = await deliver("A");
  const image = ready(large[0]);
  assert.equal(
    image.data,
    (await readFile(icon("512x512@2x"))).toString("base64")
  );
  assert(large.every((item) => ready(item) === image));
  assert.equal(await deliver("B"), full);
  assert.equal(small.getSnapshot().status, "budget");
  await flush();
  assert.equal(pending.length, 0);
  large[0].release();
  large[0].release();
  await flush();
  const refilled = await deliver("B");
  assert.equal(
    ready(small).data,
    (await readFile(icon("512x512"))).toString("base64")
  );
  assert(large.slice(1).every((item) => ready(item) === image));
  const combined = refilled + image.width * image.height * 4;
  assert(combined > MAX_IMAGE_CACHE_BYTES);
  a.close();
  const onlyB = usage();
  assert.equal(ready(small).width, 512);
  b.close();
  assert.deepEqual(events, ["budget", "ready", "released"]);
  const retry = await empty();
  assert.equal(retry, "ABB");

  const c = shared.attach(second),
    d = shared.attach(first);
  const earlier = acquire(c);
  assert.equal(await deliver("B"), onlyB);
  const later = four(d);
  assert.equal(await deliver("A"), refilled);
  assert.equal(later[3].getSnapshot().status, "budget");
  assert.equal(ready(earlier).width, 512);
  c.close();
  await flush();
  assert.equal(usage(), full);
  assert(later.every((item) => ready(item) === ready(later[0])));
  d.close();
  const reuse = await empty();
  assert.equal(reuse, "BA");

  const stale = shared.attach(first),
    queued = shared.attach(second);
  const revoked = acquire(stale);
  const removed = acquire(queued);
  queued.close();
  stale.close();
  assert.equal(
    stale.acquire("a.png", () => undefined),
    null
  );
  const fresh = shared.attach(first);
  const replacement = acquire(fresh);
  assert.equal(usage(), 0);
  assert.equal(reads.length, 1);
  assert.equal(await deliver("A"), 0);
  assert.equal(revoked.getSnapshot().status, "released");
  assert.equal(removed.getSnapshot().status, "released");
  assert.equal(replacement.getSnapshot().status, "loading");
  await deliver("A");
  assert.equal(ready(replacement).width, 1024);
  fresh.close();
  const reopen = await empty();
  assert.equal(reopen, "AA");

  let notifications = 0;
  const reentrant = sharedImages((request) => {
    const response = transport(request);
    closing.close();
    return response;
  });
  const closing = reentrant.attach(second);
  const cancelled = closing.acquire("a.png", () => notifications++);
  assert.equal(cancelled, null);
  const revokedState = reentrant.diagnostics();
  assert.equal(revokedState.routes, 0);
  assert.equal(revokedState.entries, 0);
  assert(revokedState.running);
  const last = pending.shift();
  assert(last);
  await last();
  await flush();
  assert.equal(notifications, 0);
  assert.deepEqual(reentrant.diagnostics(), shared.diagnostics());
  assert.equal(await empty(), "B");

  // A release can be real but still too small to make the waiting result fit.
  // Compare separate releases with several releases in the same turn.
  async function pressure(batched: boolean) {
    const x = shared.attach(first),
      y = shared.attach(tiny),
      z = shared.attach(second);
    const visible = four(x);
    const extras = [acquire(y), acquire(y), acquire(y), acquire(y)];
    const waiting = acquire(z);
    await deliver("A");
    await deliver("T");
    await deliver("B");
    assert.equal(waiting.getSnapshot().status, "budget");
    for (const item of extras.slice(0, 3)) {
      item.release();
      if (!batched) {
        await flush();
        assert.equal(pending.length, 0);
        assert.equal(timers.size, 1);
        assert.equal(waiting.getSnapshot().status, "budget");
      }
    }
    if (batched) await flush();
    assert.equal(pending.length, 0);
    assert.equal(timers.size, 1);
    assert.equal(waiting.getSnapshot().status, "budget");
    assert.equal(ready(extras[3]).width, 16);
    assert(visible.every((item) => ready(item).width === 1024));
    visible[0].release();
    await flush();
    assert.equal(timers.size, 0);
    await deliver("B");
    assert.equal(ready(waiting).width, 512);
    x.close();
    y.close();
    z.close();
    return empty();
  }
  const separate = await pressure(false);
  const batched = await pressure(true);
  assert.equal(separate, "ATBB");
  assert.equal(batched, "ATBB");

  // No asset epoch change or large release: the file is now smaller on disk.
  const real = sharedImages(transport);
  const x = real.attach(first),
    y = real.attach(tiny),
    z = real.attach(second);
  const keep = four(x);
  const extra = acquire(y);
  const changed = acquire(z);
  async function finishReal() {
    const job = pending.shift();
    assert(job);
    await job();
    await flush();
  }
  await finishReal();
  await finishReal();
  await finishReal();
  assert.equal(changed.getSnapshot().status, "budget");
  const path = join(root, "second", "a.png");
  await copyFile(icon("64x64"), path);
  extra.release();
  await flush();
  assert.equal(pending.length, 0);
  for (let n = 0; !pending.length && n < 200; n++) await Bun.sleep(10);
  await finishReal();
  const changedWidth = ready(changed).width;
  assert.equal(changedWidth, 64);
  assert.equal(ready(changed).data, (await readFile(path)).toString("base64"));
  assert(keep.every((item) => ready(item).width === 1024));
  x.close();
  y.close();
  z.close();
  await flush();
  assert.deepEqual(real.diagnostics(), shared.diagnostics());
  const smaller = await empty();
  assert.equal(smaller, "ATBB");
  await copyFile(icon("512x512"), path);

  const throwing = shared.attach(second);
  const failing = acquire(throwing, "a.png", () => {
    if (failing.getSnapshot().status === "released") throw Error("consumer");
  });
  const survivor = acquire(throwing);
  await deliver("B");
  assert.throws(() => throwing.close(), AggregateError);
  assert.equal(survivor.getSnapshot().status, "released");
  assert.equal(await empty(), "B");
  return {
    budget: MAX_IMAGE_CACHE_BYTES,
    combined,
    full,
    refilled,
    onlyB,
    retry,
    reuse,
    reopen,
    separate,
    batched,
    smaller,
    changedWidth,
    closed: shared.diagnostics(),
  };
}

try {
  const report = await measure();
  console.info(
    JSON.stringify(
      {
        version: version.version,
        build: version.hash,
        bun: Bun.version,
        ...report,
      },
      null,
      2
    )
  );
} finally {
  await service.dispose();
  await rm(root, { recursive: true });
}
