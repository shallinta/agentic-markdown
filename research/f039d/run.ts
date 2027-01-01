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
import {
  createEditingImagePool,
  type EditingImagePool,
  type EditingImageLease,
} from "../../apps/desktop/src/client/editing-image-pool";
import {
  MAX_IMAGE_BYTES,
  MAX_IMAGE_CACHE_BYTES,
} from "../../apps/desktop/src/shared/local-images";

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
const root = await mkdtemp(join(tmpdir(), "agentic-f039d-"));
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

const reservation = Math.ceil(MAX_IMAGE_BYTES / 3) * 8;
function account(
  pool: EditingImagePool,
  entries: number,
  retained: number,
  presentation: number,
  running = false
) {
  const actual = pool.diagnostics();
  assert.deepEqual(actual, {
    entries,
    retained,
    presentation,
    running,
    inflight: running ? reservation : 0,
  });
  assert(actual.retained + actual.presentation <= MAX_IMAGE_CACHE_BYTES);
  return actual;
}
function acquire(pool: EditingImagePool, ref = "a.png") {
  const lease = pool.acquire(ref, () => undefined);
  assert(lease);
  return lease;
}
function ready(lease: EditingImageLease) {
  const state = lease.getSnapshot();
  assert(state.status === "ready");
  return state.result;
}
function controlled(handle: string) {
  // Hold transport delivery after real file access. No OS-level cancellation is inferred.
  const receipts: { read: Promise<void>; deliver: () => void }[] = [];
  const pool = createEditingImagePool(handle, (request) => {
    const read = service.readLocalImage(request);
    let deliver!: () => void;
    const gate = new Promise<void>((resolve) => {
      deliver = resolve;
    });
    receipts.push({
      read: read.then((result) => {
        assert(result.ok);
      }),
      deliver,
    });
    return gate.then(() => read);
  });
  async function finish(index: number) {
    const job = receipts[index];
    assert(job);
    await job.read;
    job.deliver();
    await Bun.sleep(0);
  }
  return { pool, receipts, finish };
}

async function measure() {
  const first = await open("first", "512x512@2x");
  const second = await open("second", "512x512");
  const a = controlled(first),
    b = controlled(second);
  const px = 1024 * 1024 * 4;
  const bytes = await readFile(icon("512x512@2x"));
  const retained = px + Math.ceil(bytes.length / 3) * 8;
  const capacity = Math.floor((MAX_IMAGE_CACHE_BYTES - retained) / px);
  assert(capacity >= 3 && capacity <= 5);
  try {
    const one = acquire(a.pool),
      two = acquire(a.pool, "%61.png");
    const waiting = account(a.pool, 1, 0, 0, true);
    assert.equal(a.receipts.length, 1);
    await a.finish(0);
    const result = ready(one);
    assert(result === ready(two));
    assert.equal(result.data, bytes.toString("base64"));
    assert.equal(result.width, 1024);
    const shared = account(a.pool, 1, retained, 2 * px);
    const more = Array.from({ length: capacity - 2 }, () => acquire(a.pool));
    for (const lease of more) assert(ready(lease) === result);
    const blocked = acquire(a.pool);
    assert.equal(blocked.getSnapshot().status, "budget");
    const full = account(a.pool, 1, retained, capacity * px);
    one.release();
    one.release();
    const freed = account(a.pool, 1, retained, (capacity - 1) * px);
    await Bun.sleep(0);
    assert(ready(blocked) === result);
    account(a.pool, 1, retained, capacity * px);
    const sharedReads = a.receipts.length;
    assert.equal(sharedReads, 1);

    const other = acquire(b.pool);
    await b.finish(0);
    const otherBytes = await readFile(icon("512x512"));
    const otherPixels = 512 * 512 * 4;
    assert.equal(ready(other).width, 512);
    assert.notEqual(ready(other).identity, result.identity);
    assert.equal(ready(other).data, otherBytes.toString("base64"));
    const otherPool = account(
      b.pool,
      1,
      Math.ceil(otherBytes.length / 3) * 8 + otherPixels,
      otherPixels
    );
    assert.equal(b.receipts.length, 1);
    account(a.pool, 1, retained, capacity * px);
    // Both views are live in this experiment. Their individual budgets do
    // not establish a shared cap. Report the sum, without enforcing an overrun.
    const combined =
      full.retained +
      full.presentation +
      otherPool.retained +
      otherPool.presentation;
    for (const lease of more) lease.release();
    blocked.release();
    account(a.pool, 1, retained, px);
    two.release();
    const empty = account(a.pool, 0, 0, 0);
    assert.equal(ready(other).width, 512);
    b.pool.dispose();
    assert.equal(other.getSnapshot().status, "released");
    account(b.pool, 0, 0, 0);

    const stale = acquire(a.pool);
    await a.receipts[1].read;
    a.pool.invalidate();
    assert.equal(stale.getSnapshot().status, "released");
    const revoked = account(a.pool, 0, 0, 0, true);
    const fresh = acquire(a.pool);
    assert.equal(a.receipts.length, 2);
    await a.finish(1);
    assert.equal(fresh.getSnapshot().status, "loading");
    assert.equal(a.receipts.length, 3);
    account(a.pool, 1, 0, 0, true);
    await a.finish(2);
    assert.equal(ready(fresh).identity, result.identity);
    account(a.pool, 1, retained, px);
    fresh.release();
    account(a.pool, 0, 0, 0);

    const closing = acquire(a.pool);
    await a.receipts[3].read;
    a.pool.dispose();
    assert.equal(closing.getSnapshot().status, "released");
    assert.equal(
      a.pool.acquire("a.png", () => undefined),
      null
    );
    account(a.pool, 0, 0, 0, true);
    for (const handle of [first, second]) {
      assert(
        (
          await service.release({
            protocolVersion: 1,
            requestId: crypto.randomUUID(),
            handle,
          })
        ).ok
      );
      const denied = await service.readLocalImage({
        protocolVersion: 1,
        requestId: crypto.randomUUID(),
        handle,
        reference: "a.png",
      });
      assert(!denied.ok && denied.error === "UNAVAILABLE");
    }
    await a.finish(3);
    assert.equal(closing.getSnapshot().status, "released");
    const closed = account(a.pool, 0, 0, 0);
    return {
      budget: MAX_IMAGE_CACHE_BYTES,
      capacity,
      sharedDemand: capacity + 1,
      sharedReads,
      combined,
      firstPoolReads: a.receipts.length,
      otherPoolReads: b.receipts.length,
      waiting,
      shared,
      full,
      freed,
      otherPool,
      empty,
      revoked,
      closed,
    };
  } finally {
    a.pool.dispose();
    b.pool.dispose();
  }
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
