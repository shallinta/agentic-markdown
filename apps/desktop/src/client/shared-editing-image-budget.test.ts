import { expect, test } from "bun:test";

import type { LocalImageRequest } from "../shared/local-images";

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
