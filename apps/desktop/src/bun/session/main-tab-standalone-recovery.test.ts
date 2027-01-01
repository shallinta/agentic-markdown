import { expect, test } from "bun:test";
import { rename, stat, writeFile } from "node:fs/promises";

import { MAX_DOCUMENT_BYTES } from "../../shared/documents";
import { createDocumentService } from "../documents";
import {
  authorizeSingleFile,
  fileFingerprint,
} from "../documents/path-authorization";
import { authorizeRoot, verifyRoot } from "../workspace/authorization";

import { fixture, request, text } from "./main-tab-mixed-test-fixture";
import { selectStandaloneForRecovery as select } from "./main-tab-standalone-recovery";

async function setup() {
  const f = await fixture();
  const path = f.explicitPath;
  const expected = {
    path,
    fingerprint: fileFingerprint(await stat(path, { bigint: true })),
  };
  const state = {
    picked: path as string | null,
    reads: 0,
    recent: 0,
    live: true,
    cancelOnRead: false,
  };
  const documents = createDocumentService({
    pickFile: () => Promise.resolve(state.picked),
    onStandaloneSelected() {
      state.recent++;
    },
    onTiming(phase) {
      if (phase === "diskReadMs") {
        state.reads++;
        if (state.cancelOnRead) state.live = false;
      }
    },
  });
  const current = () => state.live;
  return {
    f,
    path,
    expected,
    state,
    documents,
    current,
    async close() {
      await documents.dispose();
      await f.close();
    },
  };
}

test("picker reads the current standalone body once and verifies it alongside a scoped snapshot", async () => {
  const s = await setup();
  const { f, path, expected, state, documents, current } = s;
  try {
    await writeFile(path, "rev 2");
    const selected = await select(documents, expected, current);
    if (selected.status !== "ready") throw Error(selected.status);
    expect(selected.snapshot.text).toBe("rev 2");
    expect(selected.current()).toBe(true);
    expect(state.reads).toBe(1);
    expect(state.recent).toBe(0);
    const root = await authorizeRoot(f.roots[1]);
    const peer = await documents.openAuthorized(
      request(),
      () => authorizeSingleFile(f.files[1]),
      { verify: () => verifyRoot(root) },
      {
        maxBytes: MAX_DOCUMENT_BYTES,
        retainRecoveryStamp: true,
        check: () => undefined,
        verify: () => Promise.resolve(),
      }
    );
    if (!peer.ok || !peer.snapshot) throw Error("missing peer");
    const pair = [peer.snapshot, selected.snapshot];
    expect(await documents.verifyRecoverySnapshots(pair, () => undefined)).toBe(
      true
    );
    expect(selected.current()).toBe(true);
    expect(
      documents.currentRecoverySnapshot(
        { ...selected.snapshot },
        selected.requestId
      )
    ).toBe(false);
    await writeFile(path, "rev 3");
    expect(await documents.verifyRecoverySnapshots(pair, () => undefined)).toBe(
      false
    );
    expect(selected.current()).toBe(false);
    expect(state.reads).toBe(2);
    expect(await Promise.all([selected.release(), selected.release()])).toEqual(
      ["released", "released"]
    );
    expect(documents.locations().map((r) => r.handle)).toEqual([
      peer.snapshot.handle,
    ]);
  } finally {
    await s.close();
  }
});

test("a cancelled, mismatched or replaced selection grants nothing and never reads a body", async () => {
  const s = await setup();
  const { f, path, expected, state, documents, current } = s;
  try {
    state.picked = null;
    expect(await select(documents, expected, current)).toEqual({
      status: "cancelled",
    });
    state.picked = f.files[0];
    expect(await select(documents, expected, current)).toEqual({
      status: "unavailable",
    });
    state.picked = path;
    await rename(path, path + ".old");
    await writeFile(path, text);
    expect(await select(documents, expected, current)).toEqual({
      status: "unavailable",
    });
    expect(state.reads).toBe(0);
    expect(documents.locations()).toEqual([]);
    expect(state.recent).toBe(0);
  } finally {
    await s.close();
  }
});

test("normal opening keeps its recent record and cannot be borrowed or superseded by a recovery selection", async () => {
  const s = await setup();
  const { expected, state, documents, current } = s;
  try {
    const normal = await documents.select(request());
    if (!normal.ok || !normal.snapshot)
      throw Error("missing ordinary document");
    expect(
      documents.ownsRecoverySnapshot(normal.snapshot, normal.requestId)
    ).toBe(false);
    expect(await select(documents, expected, current)).toEqual({
      status: "unavailable",
    });
    expect(
      await select(
        { ...documents, selectForRecovery: () => Promise.resolve(normal) },
        expected,
        current
      )
    ).toEqual({ status: "unknown" });
    expect(documents.locations().map((r) => r.handle)).toEqual([
      normal.snapshot.handle,
    ]);
    expect(state.reads).toBe(1);
    expect(state.recent).toBe(1);
  } finally {
    await s.close();
  }
});

test("a late recovery release waits for a concurrent write barrier and allows a retry", async () => {
  const s = await setup();
  const { expected, state, documents, current } = s;
  const gate = Promise.withResolvers<boolean>();
  const releasing = Promise.withResolvers<void>();
  let barrier: Promise<boolean> | undefined;
  try {
    const pending = select(
      {
        ...documents,
        async selectForRecovery(...args) {
          const response = await documents.selectForRecovery(...args);
          barrier = documents.withWriteBarrier(() => gate.promise);
          state.live = false;
          return response;
        },
        release(input) {
          releasing.resolve();
          return documents.release(input);
        },
      },
      expected,
      current
    );
    await releasing.promise;
    expect(documents.locations()).toHaveLength(1);
    gate.resolve(true);
    expect(await barrier).toBe(true);
    expect(await pending).toEqual({ status: "stale" });
    expect(documents.locations()).toEqual([]);
    state.live = true;
    const retry = await select(documents, expected, current);
    if (retry.status !== "ready") throw Error(retry.status);
    expect(await retry.release()).toBe("released");
    expect(documents.locations()).toEqual([]);
  } finally {
    gate.resolve(true);
    await s.close();
  }
});

test("cancellation during a read or after commit leaves no pending standalone grant", async () => {
  const s = await setup();
  const { expected, state, documents, current } = s;
  try {
    state.cancelOnRead = true;
    expect(await select(documents, expected, current)).toEqual({
      status: "stale",
    });
    expect(documents.locations()).toEqual([]);
    state.live = true;
    state.cancelOnRead = false;
    const result = await select(
      {
        ...documents,
        async selectForRecovery(...args) {
          const response = await documents.selectForRecovery(...args);
          expect(response.ok).toBe(true);
          state.live = false;
          return response;
        },
      },
      expected,
      current
    );
    expect(result).toEqual({ status: "stale" });
    expect(documents.locations()).toEqual([]);
    expect(state.recent).toBe(0);
  } finally {
    await s.close();
  }
});
