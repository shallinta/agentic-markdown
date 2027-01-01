import { expect, test } from "bun:test";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { createDocumentController } from "../../client/documents";
import { createMainTabRecovery } from "../../client/main-tab-recovery";
import { createFolderWorkspace } from "../../client/workspace";
import { PACKAGED_VIEW_URL } from "../../security/shell-policy";
import {
  validMainTabRecoveryRequest,
  validMainTabRecoveryResponse,
} from "../../shared/main-tab-recovery";
import { createIndependentTabReader } from "../session/main-tab-independent-reader";
import {
  fixture,
  inputTab,
  mixedTestSession,
  request,
} from "../session/main-tab-mixed-test-fixture";
import { createRoutedMainTabCheckpoint } from "../session/main-tab-routed-checkpoint";
import { createSingleMainTabRecoveryReader } from "../session/main-tab-single-recovery";

import { createMainTabCheckpointRPC } from "./main-tab-checkpoint";
import { createMainTabRecoveryRPC } from "./main-tab-recovery";

const allowed = () => true;
const ready = { data: { detail: PACKAGED_VIEW_URL } };
const opening = () => ({ ...request(), op: "open-standalone" as const });
async function setup(dropCleanup = false, mixed = false, stepped = false) {
  const f = await fixture();
  const dir = f.settingsDir;
  const path = join(dir, "main-tab-session-mixed-checkpoint.json");
  const writer = createRoutedMainTabCheckpoint(dir, f);
  const saved = await f.openExplicit();
  const input = { tabs: [inputTab(saved, "source", true)], activeIndex: 0 };
  if (mixed) {
    input.tabs.push(inputTab(await f.openFolderTab(0)));
    input.activeIndex = 1;
  }
  if (stepped) input.tabs.push(inputTab(await f.openExplicit(f.files[1])));
  expect(await writer.write(input, allowed)).toEqual({ status: "committed" });
  const bytes = await readFile(path);
  const choices: (() => Promise<string | null>)[] = [];
  let picks = 0;
  const fresh = mixedTestSession({
    ...f,
    pickFile: async () => {
      picks++;
      return (await choices.shift()?.()) ?? null;
    },
  });
  const owner = createRoutedMainTabCheckpoint(dir, fresh);
  const checkpoint = createMainTabCheckpointRPC(
    true,
    allowed,
    () => owner,
    true
  );
  const reader = createIndependentTabReader(dir, fresh);
  const rpc = createMainTabRecoveryRPC(
    true,
    allowed,
    () => createSingleMainTabRecoveryReader(dir, fresh),
    () => checkpoint.prepareClaim(),
    undefined,
    undefined,
    () => reader
  );
  const folders = createFolderWorkspace(async (r) => {
    const reply = await fresh.workspace.request(r);
    if (r.op === "select") {
      for (let i = 0; i < 500; i++) {
        const state = await fresh.workspace.request({
          ...request(),
          op: "state",
        });
        if (state.ok && state.roots[0]?.status === "complete") break;
        await Bun.sleep(2);
      }
      await fresh.roster.drain();
    }
    return reply;
  });
  const controller = createDocumentController({
    selectDocument: (r) => fresh.documents.select(r),
    cancelDocument: (r) => fresh.documents.cancel(r),
    readDocument: (r) => fresh.documents.read(r),
    releaseDocument: (r) => fresh.documents.release(r),
  });
  const recovery = createMainTabRecovery(
    controller,
    folders,
    async (r) => {
      const reply = await rpc.request(r);
      if (dropCleanup && r.op === "finish" && !r.adopted) {
        dropCleanup = false;
        throw Error("Lost cleanup acknowledgement");
      }
      return reply;
    },
    allowed
  );
  checkpoint.ready(ready);
  rpc.ready(ready);
  return {
    f,
    fresh,
    path,
    bytes,
    writer,
    owner,
    reader,
    controller,
    choices,
    rpc,
    checkpoint,
    recovery,
    folders,
    async reselectRoot() {
      const proof = await f.roster.confirmExpansionIdentity(f.roots[0]);
      if (!proof) throw Error("missing root");
      await recovery.reselect(proof.id, f.roots[0]);
      const root = folders.getSnapshot().roots[0];
      return {
        root: root.handle,
        generation: root.generation,
        expectedRootId: proof.id,
      };
    },
    get picks() {
      return picks;
    },
    async close() {
      recovery.cancel();
      controller.dispose();
      folders.dispose();
      rpc.dispose();
      checkpoint.dispose();
      await Promise.all([owner.close(), reader.close(), writer.close()]);
      await fresh.close();
      await f.close();
    },
  };
}

for (const mixed of [false, true])
  test(
    "stepped picker resumes without partial tabs, mixed=" + String(mixed),
    async () => {
      const t = await setup(false, mixed, true);
      try {
        if (mixed) await t.reselectRoot();
        const roots = mixed ? 1 : 0;
        const select = () => t.recovery.reselectStandalone(roots, 2);
        const sizes: number[] = [];
        t.controller.subscribe(() =>
          sizes.push(t.controller.getSnapshot().tabs.length)
        );
        t.choices.push(
          () => Promise.resolve(t.f.files[1]),
          () => Promise.resolve(null),
          () => Promise.resolve(t.f.files[1]),
          () => Promise.resolve(t.f.files[0]),
          () => Promise.resolve(t.f.explicitPath)
        );
        for (const reason of [
          undefined,
          "cancelled",
          "unavailable",
          "unavailable",
        ] as const) {
          const before = t.picks;
          expect(t.recovery.canReselectStandalone(roots)).toBe(true);
          expect(await select()).toBe("pending");
          expect(t.recovery.fileProgress()?.reason).toBe(reason);
          expect(t.recovery.fileProgress()?.selected).toBe(1);
          expect(t.picks).toBe(before + 1);
          expect(t.fresh.documents.locations()).toEqual([]);
          expect(t.controller.getSnapshot().tabs).toHaveLength(0);
          expect(await readFile(t.path)).toEqual(t.bytes);
        }
        expect(await select()).toBe("restored");
        expect(t.picks).toBe(5);
        expect(t.recovery.fileProgress()).toBeUndefined();
        const { tabs, snapshot } = t.controller.getSnapshot();
        expect(tabs.map((tab) => tab.explicitStandalone)).toEqual(
          mixed ? [true, false, true] : [true, true]
        );
        expect(sizes.every((size) => size === 0 || size === tabs.length)).toBe(
          true
        );
        expect(snapshot).toBe(tabs[roots]);
        expect(t.controller.isTabPinned(tabs[0].documentId)).toBe(true);
        expect(t.controller.getMode(tabs[0].documentId)).toBe("source");
        expect((await t.owner.prune(tabs[0], allowed)).status).toBe(
          "committed"
        );
      } finally {
        await t.close();
      }
    }
  );

for (const mixed of [false, true])
  test(
    "ordinary picker cancellation preserves the exact paused request, mixed=" +
      String(mixed),
    async () => {
      const t = await setup(false, mixed, true);
      try {
        const roots = mixed ? 1 : 0;
        if (mixed) await t.reselectRoot();
        t.choices.push(
          () => Promise.resolve(null),
          () => Promise.resolve(t.f.explicitPath),
          () => Promise.resolve(null),
          () => Promise.resolve(t.f.files[1])
        );
        await t.controller.select();
        expect(t.recovery.canReselectStandalone(roots)).toBe(true);
        expect(await t.recovery.reselectStandalone(roots, 2)).toBe("pending");
        const progress = t.recovery.fileProgress();
        expect(progress?.selected).toBe(1);
        const dialog = t.controller.select();
        expect(t.recovery.canReselectStandalone(roots)).toBe(false);
        expect(await t.recovery.reselectStandalone(roots, 2)).toBeUndefined();
        await dialog;
        expect(t.recovery.fileProgress()).toBe(progress);
        expect(t.fresh.documents.locations()).toEqual([]);
        expect(await readFile(t.path)).toEqual(t.bytes);
        expect(await t.recovery.reselectStandalone(roots, 2)).toBe("restored");
        expect(t.controller.getSnapshot().tabs).toHaveLength(roots + 2);
        expect(t.picks).toBe(4);
      } finally {
        await t.close();
      }
    }
  );

test("ordinary open retires a paused request and rescan during picker invalidates roots", async () => {
  for (const rescan of [false, true]) {
    const t = await setup(false, true, true);
    try {
      const root = await t.reselectRoot();
      t.choices.push(
        () => Promise.resolve(t.f.explicitPath),
        async () => {
          if (!rescan) return t.f.files[0];
          await t.folders.rescan(root.root);
          return null;
        }
      );
      expect(await t.recovery.reselectStandalone(1, 2)).toBe("pending");
      const progress = t.recovery.fileProgress()!;
      await t.controller.select();
      expect(t.recovery.fileProgress()).toBeUndefined();
      expect(t.recovery.canReselectStandalone(1)).toBe(false);
      expect(t.controller.getSnapshot().tabs).toHaveLength(rescan ? 0 : 1);
      expect(
        (
          await t.rpc.request({
            ...request(),
            requestId: progress.requestId,
            op: "continue",
            step: progress.step,
          })
        ).status
      ).toBe("rejected");
      expect(t.picks).toBe(2);
    } finally {
      await t.close();
    }
  }
});

test("step receipts reject replay, injected paths, premature adoption and late continuation", async () => {
  const t = await setup(false, false, true);
  try {
    const base = request();
    const open = { ...base, op: "open-stepped", roots: [], total: 2 };
    const next = { ...base, op: "continue", step: 1 };
    expect(
      validMainTabRecoveryRequest({ ...open, path: t.f.explicitPath })
    ).toBe(false);
    expect(validMainTabRecoveryRequest({ ...next, step: 0 })).toBe(false);
    expect(
      validMainTabRecoveryRequest({ ...next, path: t.f.explicitPath })
    ).toBe(false);
    expect(
      (await t.rpc.request({ ...open, ...request(), total: 3 })).status
    ).toBe("rejected");
    expect(t.picks).toBe(0);
    t.choices.push(
      () => Promise.resolve(t.f.explicitPath),
      () => Promise.resolve(null)
    );
    const first = await t.rpc.request(open);
    expect(first).toEqual({
      ...base,
      status: "pending",
      selected: 1,
      total: 2,
      step: 1,
    });
    expect(
      validMainTabRecoveryResponse(
        { ...first, path: "leak" },
        base.requestId,
        "stepped"
      )
    ).toBe(false);
    expect(
      (await t.rpc.request({ ...base, op: "finish", adopted: true })).status
    ).toBe("rejected");
    expect(
      (await t.rpc.request({ ...base, op: "group-item", index: 0 })).status
    ).toBe("rejected");
    expect((await t.rpc.request({ ...next, step: 2 })).status).toBe("rejected");
    const pending = t.rpc.request(next);
    expect((await t.rpc.request(next)).status).toBe("rejected");
    expect(await pending).toEqual({
      ...base,
      status: "pending",
      reason: "cancelled",
      selected: 1,
      total: 2,
      step: 2,
    });
    expect((await t.rpc.request(next)).status).toBe("rejected");
    expect(
      (await t.rpc.request({ ...base, op: "finish", adopted: false })).status
    ).toBe("finished");
    expect((await t.rpc.request({ ...next, step: 2 })).status).toBe("rejected");
    expect(t.picks).toBe(2);
    for (const standaloneIndices of [[0], [0, 0], [1, 0], [0, 2]]) {
      expect(
        validMainTabRecoveryResponse(
          {
            ...base,
            status: "group",
            count: 2,
            activeIndex: 1,
            standaloneIndices,
          },
          base.requestId,
          "stepped"
        )
      ).toBe(false);
    }
  } finally {
    await t.close();
  }
});

test("abandoning a paused sequence releases the slot before retry even after a lost cleanup reply", async () => {
  const t = await setup(true, false, true);
  try {
    const select = () => t.recovery.reselectStandalone(0, 2);
    t.choices.push(
      () => Promise.resolve(t.f.explicitPath),
      () => Promise.resolve(t.f.files[1])
    );
    expect(await select()).toBe("pending");
    t.recovery.cancel();
    expect(t.recovery.fileProgress()).toBeUndefined();
    expect(await select()).toBe("pending");
    expect(t.recovery.fileProgress()?.selected).toBe(1);
    await writeFile(t.path, Buffer.concat([t.bytes, Buffer.from("\n")]));
    expect(await select()).toBeUndefined();
    expect(t.picks).toBe(2);
    expect(t.fresh.documents.locations()).toEqual([]);
    expect(t.controller.getSnapshot().tabs).toHaveLength(0);
  } finally {
    await t.close();
  }
});

test("mixed selection waits for an explicit action and can retry before atomic group adoption", async () => {
  const t = await setup(true, true);
  try {
    expect(t.recovery.canReselectStandalone(1)).toBe(false);
    await t.reselectRoot();
    expect(t.picks).toBe(0);
    expect(t.recovery.canReselectStandalone(1)).toBe(true);
    expect(t.recovery.canReselectStandalone(0)).toBe(false);
    const sizes: number[] = [];
    t.controller.subscribe(() =>
      sizes.push(t.controller.getSnapshot().tabs.length)
    );
    t.choices.push(
      () => Promise.resolve(null),
      () => Promise.resolve(t.f.files[1]),
      () => Promise.resolve(t.f.explicitPath)
    );
    expect(await t.recovery.reselectStandalone(1)).toBe("cancelled");
    expect(await t.recovery.reselectStandalone(1)).toBeUndefined();
    expect(t.fresh.documents.locations()).toHaveLength(0);
    expect(t.controller.getSnapshot().tabs).toHaveLength(0);
    expect(await readFile(t.path)).toEqual(t.bytes);
    expect(await t.recovery.reselectStandalone(1)).toBe("restored");
    expect(t.picks).toBe(3);
    expect(sizes).not.toContain(1);
    const { tabs, snapshot } = t.controller.getSnapshot();
    expect(tabs.map((tab) => tab.explicitStandalone)).toEqual([true, false]);
    expect(snapshot).toBe(tabs[1]);
    expect(t.controller.isTabPinned(tabs[0].documentId)).toBe(true);
    expect(t.controller.getMode(tabs[0].documentId)).toBe("source");
    expect(await readFile(t.path)).toEqual(t.bytes);
    expect(await t.owner.prune(tabs[0], allowed)).toEqual({
      status: "committed",
    });
    expect(JSON.parse(await readFile(t.path, "utf8"))).toMatchObject({
      data: { tabs: [{ kind: "root" }] },
    });
    expect(await t.owner.clear(allowed)).toEqual({ status: "committed" });
  } finally {
    await t.close();
  }
});

test("a rescan invalidates the previous mixed selection before opening a picker", async () => {
  const t = await setup(false, true);
  try {
    const root = await t.reselectRoot();
    await t.folders.rescan(root.root);
    expect(t.recovery.canReselectStandalone(1)).toBe(false);
    expect(await t.recovery.reselectStandalone(1)).toBeUndefined();
    expect(t.picks).toBe(0);
    expect(await readFile(t.path)).toEqual(t.bytes);
  } finally {
    await t.close();
  }
});

test("a mixed group rejects changed record between items and releases both authorizations", async () => {
  const t = await setup(false, true);
  try {
    const root = await t.reselectRoot();
    const req = { ...request(), op: "open-mixed", roots: [root] };
    expect(validMainTabRecoveryRequest({ ...req, roots: [] })).toBe(false);
    expect(
      validMainTabRecoveryRequest({ ...req, path: t.f.explicitPath })
    ).toBe(false);
    expect(validMainTabRecoveryRequest({ ...req, roots: [root, root] })).toBe(
      false
    );
    t.choices.push(() => Promise.resolve(t.f.explicitPath));
    const result = await t.rpc.request(req);
    expect(result).toMatchObject({
      status: "group",
      count: 2,
      standaloneIndex: 0,
    });
    expect(validMainTabRecoveryResponse(result, req.requestId)).toBe(false);
    expect(
      validMainTabRecoveryResponse(
        { ...result, standaloneIndex: 2 },
        req.requestId,
        "mixed"
      )
    ).toBe(false);
    const intent = { protocolVersion: 1, requestId: req.requestId };
    const first = await t.rpc.request({
      ...intent,
      op: "group-item",
      index: 0,
    });
    expect(validMainTabRecoveryResponse(first, req.requestId)).toBe(false);
    expect(
      validMainTabRecoveryResponse(first, req.requestId, "standalone-item")
    ).toBe(true);
    expect(
      (await t.rpc.request({ ...intent, op: "finish", adopted: true })).status
    ).toBe("rejected");
    const newer = Buffer.concat([t.bytes, Buffer.from("\n")]);
    await writeFile(t.path, newer);
    expect(
      (await t.rpc.request({ ...intent, op: "group-item", index: 1 })).status
    ).toBe("rejected");
    expect(t.fresh.documents.locations()).toHaveLength(0);
    expect(await readFile(t.path)).toEqual(newer);
  } finally {
    await t.close();
  }
});

test("a mixed directory survivor cannot replace the checkpoint without adoption", async () => {
  const t = await setup(false, true);
  try {
    const root = await t.reselectRoot();
    t.choices.push(() => Promise.resolve(t.f.explicitPath));
    const intent = request();
    expect(
      (await t.rpc.request({ ...intent, op: "open-mixed", roots: [root] }))
        .status
    ).toBe("group");
    await t.rpc.request({ ...intent, op: "group-item", index: 0 });
    const survivor = await t.rpc.request({
      ...intent,
      op: "group-item",
      index: 1,
    });
    if (survivor.status !== "group-item") throw Error(survivor.status);
    expect(
      (
        await t.owner.write(
          { tabs: [inputTab(survivor.snapshot)], activeIndex: 0 },
          allowed
        )
      ).status
    ).toBe("rejected");
    expect(await readFile(t.path)).toEqual(t.bytes);
    await t.rpc.request({ ...intent, op: "finish", adopted: false });
    expect(t.fresh.documents.locations()).toHaveLength(0);
  } finally {
    await t.close();
  }
});

test("standalone picker can retry after cancellation and same-name mismatch, then restore without rewriting history", async () => {
  const t = await setup();
  try {
    t.choices.push(
      () => Promise.resolve(null),
      () => Promise.resolve(t.f.files[1]),
      () => Promise.resolve(t.f.explicitPath)
    );
    const activations: string[] = [];
    t.controller.subscribeActivation((row) => activations.push(row.handle));
    expect(await t.recovery.reselectStandalone()).toBe("cancelled");
    expect(await t.recovery.reselectStandalone()).toBeUndefined();
    expect(t.fresh.documents.locations()).toHaveLength(0);
    expect(t.controller.canRestorePrimaryTab()).toBe(true);
    await writeFile(t.f.explicitPath, "# changed in place");
    expect(await t.recovery.reselectStandalone()).toBe("restored");
    const state = t.controller.getSnapshot();
    expect(state.entries).toHaveLength(1);
    expect(state.snapshot).toMatchObject({
      text: "# changed in place",
      explicitStandalone: true,
    });
    expect(t.controller.getMode(state.snapshot!.documentId)).toBe("source");
    expect(t.controller.isTabPinned(state.snapshot!.documentId)).toBe(true);
    expect(activations).toEqual([]);
    expect(await t.recovery.reselectStandalone()).toBeUndefined();
    expect(t.picks).toBe(3);
    expect(await readFile(t.path)).toEqual(t.bytes);
    expect(await t.owner.clear(allowed)).toEqual({ status: "committed" });
    expect(await readFile(t.path + ".bak")).toEqual(t.bytes);
  } finally {
    await t.close();
  }
});

test("a resumed standalone tab cannot overwrite a later external publication", async () => {
  const t = await setup();
  try {
    t.choices.push(() => Promise.resolve(t.f.explicitPath));
    expect(await t.recovery.reselectStandalone()).toBe("restored");
    const saved = t.controller.getSnapshot().snapshot!;
    const newer = Buffer.concat([t.bytes, Buffer.from("\n")]);
    await writeFile(t.path, newer);
    expect(
      (
        await t.owner.write(
          { tabs: [inputTab(saved)], activeIndex: 0 },
          allowed
        )
      ).status
    ).toBe("rejected");
    expect((await t.owner.clear(allowed)).status).toBe("rejected");
    expect(await readFile(t.path)).toEqual(newer);
  } finally {
    await t.close();
  }
});

for (const acknowledge of [true, false]) {
  test(
    "a competing publication before adoption survives subsequent tab changes, finish=" +
      acknowledge,
    async () => {
      const t = await setup();
      try {
        t.choices.push(() => Promise.resolve(t.f.explicitPath));
        const selected = await t.rpc.request(opening());
        if (selected.status !== "ready") throw Error(selected.status);
        const peer = await t.f.openExplicit(t.f.files[1]);
        expect(
          await t.writer.write(
            { tabs: [inputTab(peer)], activeIndex: 0 },
            allowed
          )
        ).toEqual({ status: "committed" });
        const newer = await readFile(t.path);
        if (acknowledge) {
          const result = await t.rpc.request({
            protocolVersion: 1,
            requestId: selected.requestId,
            op: "finish",
            adopted: true,
          });
          expect(result.status).toBe("finished");
        }
        const change = await t.checkpoint.request({
          protocolVersion: 1,
          tabs: [inputTab(selected.snapshot)],
          activeIndex: 0,
        });
        expect(change.status).toBe("rejected");
        expect(await readFile(t.path)).toEqual(newer);
      } finally {
        await t.close();
      }
    }
  );
}

test("losing the first cleanup acknowledgement still allows another explicit selection", async () => {
  const t = await setup(true);
  try {
    expect(await t.recovery.reselectStandalone()).toBe("cancelled");
    t.choices.push(() => Promise.resolve(t.f.explicitPath));
    expect(await t.recovery.reselectStandalone()).toBe("restored");
    expect(t.picks).toBe(2);
  } finally {
    await t.close();
  }
});

test("one-file intent cannot supply a path, open a group, or adopt a directory grant", async () => {
  const t = await setup();
  try {
    expect(
      validMainTabRecoveryRequest({ ...opening(), path: t.f.explicitPath })
    ).toBe(false);
    const files = [
      await t.f.openExplicit(),
      await t.f.openExplicit(t.f.files[0]),
    ];
    expect(
      await t.writer.write(
        { tabs: files.map((file) => inputTab(file)), activeIndex: 0 },
        allowed
      )
    ).toEqual({ status: "committed" });
    expect((await t.rpc.request(opening())).status).toBe("rejected");
    expect(t.picks).toBe(0);
    const reply = {
      ...request(),
      status: "ready",
      mode: "editing",
      pinned: false,
      snapshot: files[0],
    };
    expect(validMainTabRecoveryResponse(reply, reply.requestId)).toBe(false);
    expect(validMainTabRecoveryResponse(reply, reply.requestId, true)).toBe(
      true
    );
    expect(
      validMainTabRecoveryResponse(
        { ...reply, snapshot: { ...files[0], explicitStandalone: false } },
        reply.requestId,
        true
      )
    ).toBe(false);
  } finally {
    await t.close();
  }
});

test("a record change during the picker releases the late selection and retains the new bytes", async () => {
  const t = await setup();
  try {
    const newer = Buffer.concat([t.bytes, Buffer.from("\n")]);
    t.choices.push(async () => {
      await writeFile(t.path, newer);
      return t.f.explicitPath;
    });
    expect(await t.recovery.reselectStandalone()).toBeUndefined();
    expect(t.controller.canRestorePrimaryTab()).toBe(true);
    expect(t.fresh.documents.locations()).toEqual([]);
    expect(await readFile(t.path)).toEqual(newer);
    expect((await t.owner.clear(allowed)).status).toBe("rejected");
  } finally {
    await t.close();
  }
});

test("cancelling a pending picker prevents late adoption and leaves the next explicit attempt available", async () => {
  const t = await setup();
  try {
    const entered = Promise.withResolvers<void>();
    const choice = Promise.withResolvers<string>();
    t.choices.push(
      () => {
        entered.resolve();
        return choice.promise;
      },
      () => Promise.resolve(t.f.explicitPath)
    );
    const pending = t.recovery.reselectStandalone();
    await entered.promise;
    expect(await t.recovery.reselectStandalone()).toBeUndefined();
    t.recovery.cancel();
    choice.resolve(t.f.explicitPath);
    await pending;
    expect(t.fresh.documents.locations()).toEqual([]);
    expect(t.controller.canRestorePrimaryTab()).toBe(true);
    expect(await t.recovery.reselectStandalone()).toBe("restored");
    expect(t.picks).toBe(2);
  } finally {
    await t.close();
  }
});
