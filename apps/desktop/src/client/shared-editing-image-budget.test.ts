import { expect, test } from "bun:test";

import {
  MAX_IMAGE_CACHE_BYTES,
  type LocalImageRequest,
} from "../shared/local-images";

import { createSharedEditingImageBudget } from "./shared-editing-image-budget";

const flush = async () => {
  for (let i = 0; i < 8; i++) await Promise.resolve();
};
const success = (request: LocalImageRequest, width = 1, height = 1) => ({
  protocolVersion: 1,
  requestId: request.requestId,
  ok: true,
  mime: "image/png",
  data: "AAAA",
  width,
  height,
  identity: "a".repeat(64),
});
const noop = () => undefined;

test("rapid main tab switches skip disposed demand even when the old read fails", async () => {
  for (const fail of [false, true]) {
    const budget = createSharedEditingImageBudget();
    const requests: string[] = [];
    let settle: () => void = noop;
    const first = budget.attachMain("old", (request) => {
      requests.push(request.handle);
      return new Promise((resolve, reject) => {
        settle = () =>
          fail ? reject(Error("late")) : resolve(success(request, 10));
      });
    });
    const old = first.acquire("same.png", noop)!;
    first.dispose();
    for (let i = 1; i <= 8; i++) {
      const skipped = budget.attachMain(String(i), (request) => {
        requests.push(request.handle);
        return Promise.resolve(success(request));
      });
      skipped.acquire("same.png", noop);
      skipped.dispose();
    }
    const last = budget.attachMain("new", (request) => {
      requests.push(request.handle);
      return Promise.resolve(success(request, 2));
    });
    const fresh = last.acquire("same.png", noop)!;
    const alias = last.acquire("%73ame.png", noop)!;
    expect(requests).toEqual(["old"]);
    expect(old.getSnapshot().status).toBe("released");
    expect(last.diagnostics()).toMatchObject({
      running: true,
      entries: 1,
      retained: 0,
    });
    expect(fresh.getSnapshot().status).toBe("loading");
    settle();
    await flush();
    expect(requests).toEqual(["old", "new"]);
    expect(fresh.getSnapshot()).toMatchObject({
      status: "ready",
      result: { width: 2 },
    });
    expect(alias.getSnapshot()).toEqual(fresh.getSnapshot());
    expect(last.diagnostics()).toMatchObject({
      running: false,
      retained: 16,
      presentation: 16,
    });
    expect("beginEdit" in last).toBe(false);
    last.dispose();
    expect(budget.reservedBytes()).toBe(0);
    expect(budget.diagnostics()).toEqual({
      entries: 0,
      routes: 0,
      retained: 0,
      presentation: 0,
      inflight: 0,
      running: false,
    });
  }
});

test("growth coalesces displays, reads live costs and honors unsubscribe", async () => {
  const pool = createSharedEditingImageBudget();
  const scope = pool.attach("one", (r) => Promise.resolve(success(r, 4, 2)));
  const samples: number[] = [];
  const stop = pool.onGrowth(() => {
    samples.push(MAX_IMAGE_CACHE_BYTES - pool.remainingLiveBytes());
  });
  const a = scope.acquire("a.png", noop)!;
  const b = scope.acquire("a.png", noop)!;
  expect(pool.remainingLiveBytes()).toBe(MAX_IMAGE_CACHE_BYTES);
  await flush();
  expect(samples).toEqual([104]);
  const c = scope.acquire("%61.png", noop)!;
  scope.acquire("a.png", noop)!.release();
  await flush();
  expect(samples).toEqual([104, 136]);
  scope.beginEdit();
  for (const lease of [a, b, c]) lease.release();
  expect(pool.reservedBytes()).toBe(136);
  expect(pool.remainingLiveBytes()).toBe(MAX_IMAGE_CACHE_BYTES);
  await flush();
  scope.acquire("a.png", noop);
  await flush();
  expect(samples).toEqual([104, 136, 72]);
  scope.acquire("a.png", noop);
  stop();
  await flush();
  expect(samples).toEqual([104, 136, 72]);
  scope.dispose();
});

function competingViews(width = 3000, visible?: () => ReadonlySet<string>) {
  const timers: (() => void)[] = [];
  const shared = createSharedEditingImageBudget(undefined, (run) => {
    timers.push(run);
    return noop;
  });
  const reads: string[] = [];
  const a = shared.attach(
    "one",
    (r) => {
      reads.push(r.reference);
      return Promise.resolve(success(r, width, 1024));
    },
    visible
  );
  const b = shared.attach("two", (r) =>
    Promise.resolve(success(r, 1024, 1024))
  );
  const first = a.acquire("a.png", noop)!;
  const other = b.acquire("a.png", noop)!;
  return { a, b, shared, timers, reads, first, other };
}

test("continuous edits renew only the matching image, once per interval", async () => {
  let probes = 0;
  const { a, b, first, shared, timers, reads, other } = competingViews(
    3000,
    () => {
      probes++;
      return new Set(["a.png"]);
    }
  );
  await flush();
  a.beginEdit();
  first.release();
  await flush();
  for (let i = 0; i < 3; i++) {
    for (let j = 0; j < 40; j++) a.beginEdit();
    expect(probes).toBe(i);
    expect(timers).toHaveLength(i + 1);
    timers[i]();
    timers[i]();
    await flush();
    expect(probes).toBe(i + 1);
    expect(shared.reservedBytes()).toBe(3000 * 1024 * 8 + 8);
    expect(other.getSnapshot().status).toBe("budget");
  }
  expect(reads).toEqual(["a.png"]);
  const result = a.acquire("%61.png", noop)!;
  await flush();
  expect(result.getSnapshot().status).toBe("ready");
  expect(reads).toEqual(["a.png", "%61.png"]);
  expect(shared.reservedBytes()).toBe(0);
  a.dispose();
  b.dispose();
});

test("stopping, removing or revoking during continued edits releases space", async () => {
  for (const end of ["stop", "remove", "invalidate", "dispose"] as const) {
    const visible = new Set(["a.png"]);
    const { a, b, shared, first, timers, other } = competingViews(
      3000,
      () => visible
    );
    await flush();
    a.beginEdit();
    first.release();
    await flush();
    a.beginEdit();
    timers[0]();
    expect(timers).toHaveLength(2);
    if (end === "remove") {
      visible.delete("a.png");
      visible.add("other.png");
      a.beginEdit();
    } else if (end !== "stop") {
      a.beginEdit();
      a[end]();
      expect(shared.reservedBytes()).toBe(0);
    }
    timers[1]();
    await flush();
    expect(shared.reservedBytes()).toBe(0);
    expect(other.getSnapshot().status).toBe("ready");
    expect(timers).toHaveLength(2);
    a.dispose();
    b.dispose();
  }
});

test("edits reserve only bytes and re-read the current spelling before redisplay", async () => {
  const { a, b, shared, timers, reads, first, other } = competingViews();
  await flush();
  expect(other.getSnapshot().status).toBe("budget");
  let current = first;
  for (let i = 0; i < 3; i++) {
    a.beginEdit();
    current.release();
    await flush();
    expect(current.getSnapshot().status).toBe("released");
    expect(shared.reservedBytes()).toBe(3000 * 1024 * 8 + 8);
    expect(shared.diagnostics()).toMatchObject({
      retained: 0,
      presentation: 0,
      routes: 1,
    });
    timers[i - 1]?.();
    a.beginEdit();
    await flush();
    current = a.acquire("%61.png", noop)!;
    expect(current.getSnapshot().status).toBe("loading");
    await flush();
    expect(current.getSnapshot().status).toBe("ready");
    expect(shared.reservedBytes()).toBe(0);
    expect(other.getSnapshot().status).toBe("budget");
  }
  expect(reads).toEqual(["a.png", "%61.png", "%61.png", "%61.png"]);
  current.release();
  await flush();
  expect(other.getSnapshot().status).toBe("ready");
  a.dispose();
  b.dispose();
});

test("another reference cannot spend a reservation and expiry admits waiting views", async () => {
  for (const end of ["timeout", "dispose", "invalidate", "expire"] as const) {
    const { a, b, shared, timers, first, other } = competingViews();
    await flush();
    a.beginEdit();
    first.release();
    await flush();
    const changed = a.acquire("changed.png", noop)!;
    await flush();
    expect(changed.getSnapshot().status).toBe("budget");
    expect(timers).toHaveLength(1);
    if (end === "timeout") timers[0]();
    else a[end]();
    await flush();
    expect(shared.reservedBytes()).toBe(0);
    expect(other.getSnapshot().status).toBe("ready");
    a.dispose();
    b.dispose();
    expect(shared.diagnostics().routes).toBe(0);
  }
});

test("duplicate images reserve a single result and both displays", async () => {
  const { a, b, shared, first, other } = competingViews(2000);
  const alias = a.acquire("%61.png", noop)!;
  await flush();
  expect(alias.getSnapshot().status).toBe("ready");
  a.beginEdit();
  first.release();
  alias.release();
  await flush();
  expect(shared.reservedBytes()).toBe(2000 * 1024 * 12 + 8);
  expect(other.getSnapshot().status).toBe("budget");
  const one = a.acquire("a.png", noop)!;
  const two = a.acquire("a.png", noop)!;
  await flush();
  expect(one.getSnapshot().status).toBe("ready");
  expect(two.getSnapshot().status).toBe("ready");
  expect(shared.reservedBytes()).toBe(0);
  a.dispose();
  b.dispose();
});

test("a release callback reopening the same path cannot orphan its reservation", async () => {
  const shared = createSharedEditingImageBudget();
  const a = shared.attach("one", (r) =>
    Promise.resolve(success(r, 1000, 1024))
  );
  let reentry: ReturnType<typeof a.acquire> | undefined;
  const alias = a.acquire("a.png", noop)!;
  const original = a.acquire("a.png", () => {
    if (original.getSnapshot().status === "released")
      reentry = a.acquire("%61.png", noop);
  })!;
  await flush();
  a.beginEdit();
  alias.release();
  original.release();
  expect(reentry).toBeNull();
  const next = a.acquire("%61.png", noop)!;
  expect(next.getSnapshot().status).toBe("loading");
  await flush();
  expect(next.getSnapshot().status).toBe("ready");
  expect(shared.reservedBytes()).toBe(0);
  a.beginEdit();
  next.release();
  expect(shared.reservedBytes()).toBe(1000 * 1024 * 8 + 8);
  a.dispose();
  expect(shared.reservedBytes()).toBe(0);
});

test("failed replacement releases held space even with no capacity timer", async () => {
  const shared = createSharedEditingImageBudget();
  let fail = false;
  const a = shared.attach("one", (r) => {
    if (fail) throw Error("unavailable");
    return Promise.resolve(success(r, 3000, 1024));
  });
  const b = shared.attach("two", (r) =>
    Promise.resolve(success(r, 1024, 1024))
  );
  const first = a.acquire("a.png", noop)!;
  const other = b.acquire("a.png", noop)!;
  await flush();
  a.beginEdit();
  first.release();
  await flush();
  fail = true;
  const replacement = a.acquire("a.png", noop)!;
  await flush();
  expect(replacement.getSnapshot().status).toBe("failed");
  expect(shared.reservedBytes()).toBe(0);
  expect(other.getSnapshot().status).toBe("ready");
  a.dispose();
  b.dispose();
});

test("one view releasing its budget admits the other using its own reader", async () => {
  const shared = createSharedEditingImageBudget();
  const reads: string[] = [];
  const attach = (name: string, width: number) =>
    shared.attach(name, (request) => {
      reads.push([name, request.handle, request.reference].join(":"));
      return Promise.resolve(success(request, width, 1024));
    });
  const a = attach("one", 3000);
  const b = attach("two", 1024);
  const first = a.acquire("a.png", noop)!;
  const second = b.acquire("%61.png", noop)!;
  await flush();
  expect(first.getSnapshot().status).toBe("ready");
  expect(second.getSnapshot().status).toBe("budget");
  expect(shared.diagnostics().routes).toBe(2);
  a.invalidate();
  await flush();
  expect(first.getSnapshot().status).toBe("released");
  expect(second.getSnapshot().status).toBe("ready");
  expect(reads).toEqual([
    "one:one:a.png",
    "two:two:%61.png",
    "two:two:%61.png",
  ]);
  const fresh = a.acquire("a.png", noop)!;
  await flush();
  expect(fresh.getSnapshot().status).toBe("budget");
  b.dispose();
  await flush();
  expect(fresh.getSnapshot().status).toBe("ready");
  expect(b.acquire("a.png", noop)).toBeNull();
  a.dispose();
  expect(shared.diagnostics()).toEqual({
    entries: 0,
    running: false,
    inflight: 0,
    presentation: 0,
    retained: 0,
    routes: 0,
  });
});

test("invisible results cannot block each other after another view closes", async () => {
  const shared = createSharedEditingImageBudget();
  const a = shared.attach("one", (r) => Promise.resolve(success(r, 700, 1024)));
  const b = shared.attach("two", (r) =>
    Promise.resolve(success(r, r.reference === "b.png" ? 2400 : 1900, 1024))
  );
  a.acquire("a.png", noop);
  const large = b.acquire("b.png", noop)!;
  const small = b.acquire("c.png", noop)!;
  await flush();
  expect(large.getSnapshot().status).toBe("budget");
  expect(small.getSnapshot().status).toBe("ready");
  a.dispose();
  await flush();
  expect(small.getSnapshot().status).toBe("ready");
  expect(shared.diagnostics().retained).toBe(1900 * 1024 * 4 + 8);
  small.release();
  await flush();
  expect(large.getSnapshot().status).toBe("ready");
  b.dispose();
  expect(shared.diagnostics().routes).toBe(0);
});

test("old reads hold the only slot and cannot deliver into a replacement epoch", async () => {
  const shared = createSharedEditingImageBudget();
  let finish: () => void = noop;
  let reads = 0;
  const a = shared.attach("one", (request) => {
    reads++;
    return new Promise((resolve) => {
      finish = () => resolve(success(request));
    });
  });
  const b = shared.attach("two", () => {
    throw Error("cancelled reader");
  });
  const old = a.acquire("a.png", noop)!;
  const queued = b.acquire("a.png", noop)!;
  a.invalidate();
  b.dispose();
  const fresh = a.acquire("a.png", noop)!;
  const alias = a.acquire("%61.png", noop)!;
  expect(reads).toBe(1);
  expect(shared.diagnostics().routes).toBe(1);
  finish();
  await flush();
  expect(reads).toBe(2);
  expect(old.getSnapshot().status).toBe("released");
  expect(queued.getSnapshot().status).toBe("released");
  expect(fresh.getSnapshot().status).toBe("loading");
  finish();
  await flush();
  expect(alias.getSnapshot().status).toBe("ready");
  expect(shared.diagnostics().presentation).toBe(8);
  alias.release();
  expect(shared.diagnostics().routes).toBe(1);
  a.dispose();
  expect(shared.diagnostics().routes).toBe(0);
});

test("reentrant epoch change cannot release the new route for the same reference", async () => {
  const shared = createSharedEditingImageBudget();
  let reads = 0;
  const a = shared.attach("one", (request) => {
    if (++reads === 1) {
      a.invalidate();
      a.acquire("a.png", noop);
    }
    return Promise.resolve(success(request));
  });
  expect(a.acquire("a.png", noop)).toBeNull();
  await flush();
  expect(reads).toBe(2);
  expect(shared.diagnostics().routes).toBe(1);
  expect(shared.diagnostics().presentation).toBe(4);
  a.dispose();
  expect(shared.diagnostics().routes).toBe(0);
});
