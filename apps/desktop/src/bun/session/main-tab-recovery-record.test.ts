import { expect, test } from "bun:test";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { createMainTabMultiRootRecoveryReader } from "./main-tab-group-recovery";
import { createMixedMainTabCheckpointMetadataStore } from "./main-tab-mixed-metadata-store";
import {
  fixture,
  inputTab,
  mixedTestSession,
  request,
} from "./main-tab-mixed-test-fixture";
import { createRoutedMainTabCheckpoint } from "./main-tab-routed-checkpoint";
import { createSingleMainTabRecoveryReader } from "./main-tab-single-recovery";

const allowed = () => true;
const committed = { status: "committed" } as const;
const viewport = { from: 2, offset: -3, ratio: 0.4 };
const empty = { schemaVersion: 3 as const, tabs: [], activeIndex: null };

async function setup() {
  const f = await fixture();
  const fresh = mixedTestSession(f);
  const another = mixedTestSession(f);
  const dir = f.settingsDir;
  const writer = createRoutedMainTabCheckpoint(dir, f);
  const mixed = createMixedMainTabCheckpointMetadataStore(dir);
  const mixedPath = join(dir, "main-tab-session-mixed-checkpoint.json");
  const legacyPath = join(dir, "main-tab-session-checkpoint.json");
  const single = createSingleMainTabRecoveryReader(dir, fresh);
  const group = createMainTabMultiRootRecoveryReader(dir, fresh);
  const close = async () => {
    await Promise.all([
      writer.close(),
      mixed.close(),
      single.close(),
      group.close(),
    ]);
    await Promise.all([fresh.close(), another.close()]);
    await f.close();
  };
  try {
    const a = await f.openFolderTab(0);
    const b = await f.openFolderTab(1);
    const s = await f.openExplicit();
    const { handle, documentId, revision, hash } = a;
    expect(
      (
        await f.documents.observe({
          ...request(),
          handle,
          documentId,
          revision,
          hash,
          active: true,
          watchToken: crypto.randomUUID(),
          watchEpoch: 1,
        })
      ).ok
    ).toBe(true);
    expect(
      await writer.write({ tabs: [inputTab(a)], activeIndex: 0 }, allowed)
    ).toEqual(committed);
    const legacy = await readFile(legacyPath);
    const roots: {
      root: string;
      generation: number;
      expectedRootId: string;
    }[] = [];
    for (const index of [1, 0] as const) {
      const root = await fresh.selectRoot(index);
      const proof = await fresh.roster.confirmExpansionIdentity(
        root.displayPath
      );
      if (!proof) throw Error("No root proof");
      roots.push({
        root: root.handle,
        generation: root.generation,
        expectedRootId: proof.id,
      });
    }
    const read = () =>
      single.read({ ...roots[1], requestId: crypto.randomUUID() }, allowed);
    const readGroup = () =>
      group.read({ roots, requestId: crypto.randomUUID() }, allowed);
    const publish = () =>
      writer.write(
        {
          tabs: [{ ...inputTab(a, "source", true), viewport }, inputTab(s)],
          activeIndex: 1,
        },
        allowed
      );
    return {
      f,
      fresh,
      another,
      dir,
      a,
      b,
      s,
      read,
      readGroup,
      publish,
      mixed,
      writer,
      mixedPath,
      legacyPath,
      legacy,
      close,
    };
  } catch (error) {
    await close();
    throw error;
  }
}

test("legacy delivery and claim stop when a mixed session appears, even without positions", async () => {
  const t = await setup();
  const owner = createRoutedMainTabCheckpoint(t.dir, t.fresh);
  try {
    const r = await t.read();
    if (r.status !== "ready" || !r.ownership) throw Error(r.status);
    expect(r.verifyDelivery?.()).toBe(true);
    expect(await t.publish()).toEqual(committed);
    expect(
      await owner.claim(r.ownership, allowed, [inputTab(r.snapshot)])
    ).toBe(false);
    expect(r.verifyDelivery?.()).toBe(false);
    expect(await r.release()).toBe("released");
    expect((await t.read()).status).toBe("rejected");
    expect((await t.readGroup()).status).toBe("rejected");
    expect(await readFile(t.legacyPath)).toEqual(t.legacy);
  } finally {
    await owner.close();
    await t.close();
  }
});

test("saved empty, malformed, future and oversized mixed slots cannot resurrect legacy tabs", async () => {
  const t = await setup();
  try {
    for (const bytes of [
      JSON.stringify({ version: 1, data: empty }),
      "{",
      JSON.stringify({ version: 1, data: { ...empty, schemaVersion: 4 } }),
      " ".repeat(262145),
    ]) {
      await writeFile(t.mixedPath, bytes);
      expect((await t.read()).status).toBe("rejected");
      expect(await readFile(t.mixedPath, "utf8")).toBe(bytes);
      expect(await readFile(t.legacyPath)).toEqual(t.legacy);
    }
  } finally {
    await t.close();
  }
});

test("a directory-only mixed slot supplies the actual mode and position, and only its recovered grants can claim and clear", async () => {
  const t = await setup();
  const owner = createRoutedMainTabCheckpoint(t.dir, t.fresh);
  try {
    expect(await t.publish()).toEqual(committed);
    expect(
      await t.writer.prune(
        { handle: t.s.handle, documentId: t.s.documentId },
        allowed
      )
    ).toEqual(committed);
    const bytes = await readFile(t.mixedPath);
    const r = await t.read();
    if (r.status !== "ready" || !r.ownership) throw Error(r.status);
    expect(r).toMatchObject({ mode: "source", pinned: true, viewport });
    expect(r.verifyDelivery?.()).toBe(true);
    const valid = inputTab(r.snapshot, r.mode, r.pinned);
    expect(
      await owner.claim(r.ownership, allowed, [inputTab(r.snapshot)])
    ).toBe(false);
    expect(
      await owner.claim(r.ownership, allowed, [inputTab(t.b, "source", true)])
    ).toBe(false);
    const other = createRoutedMainTabCheckpoint(t.dir, t.another);
    try {
      const peer = await t.another.openFolderTab(0);
      expect(
        await other.claim(r.ownership, () => r.current(), [
          inputTab(peer, r.mode, r.pinned),
        ])
      ).toBe(false);
      expect((await other.clear(allowed)).status).toBe("rejected");
    } finally {
      await other.close();
    }
    expect(await owner.claim(r.ownership, () => r.current(), [valid])).toBe(
      true
    );
    expect(await readFile(t.mixedPath)).toEqual(bytes);
    expect(await owner.claim(r.ownership, allowed, [valid])).toBe(false);
    expect((await t.writer.clear(allowed)).status).not.toBe("unknown");
    expect(await readFile(t.mixedPath)).toEqual(bytes);
    expect(await r.release()).toBe("released");
    expect(await owner.clear(allowed)).toEqual(committed);
    expect(await t.mixed.read()).toEqual({ status: "valid", data: empty });
    expect(await readFile(t.mixedPath + ".bak")).toEqual(bytes);
  } finally {
    await owner.close();
    await t.close();
  }
});

test("manual opening supersedes an observed mixed session, then reverse authorization restores both directories and prunes the right one", async () => {
  const t = await setup();
  expect(await t.publish()).toEqual(committed);
  const owner = createRoutedMainTabCheckpoint(t.dir, t.fresh);
  const manual = createRoutedMainTabCheckpoint(t.dir, t.another);
  try {
    const before = await readFile(t.mixedPath);
    const a = await t.another.openFolderTab(0);
    const b = await t.another.openFolderTab(1);
    expect(
      await manual.write(
        { tabs: [inputTab(b, "source", true), inputTab(a)], activeIndex: 1 },
        allowed
      )
    ).toEqual(committed);
    expect(await readFile(t.mixedPath + ".bak")).toEqual(before);
    // Keep a contradictory older record to check which one actually drives recovery.
    await writeFile(t.legacyPath, t.legacy);
    const group = await t.readGroup();
    if (group.status !== "ready") throw Error(group.status);
    expect(group.activeIndex).toBe(1);
    expect(group.tabs.map((tab) => [tab.mode, tab.pinned])).toEqual([
      ["source", true],
      ["editing", false],
    ]);
    expect(await group.revalidate()).toBe(true);
    expect(group.verifyDelivery?.()).toBe(true);
    const sources = group.tabs.map((tab) =>
      inputTab(tab.snapshot, tab.mode, tab.pinned)
    );
    expect(
      await owner.claim(
        group.ownership,
        () => group.current(),
        [...sources].reverse()
      )
    ).toBe(false);
    expect(
      await owner.claim(group.ownership, () => group.current(), sources)
    ).toBe(true);
    const { documentId, handle } = sources[0];
    expect(await owner.prune({ documentId, handle }, allowed)).toEqual(
      committed
    );
    expect(await t.mixed.read()).toMatchObject({
      status: "valid",
      data: { activeIndex: 0, tabs: [{ mode: "editing", kind: "root" }] },
    });
    expect(await readFile(t.legacyPath)).toEqual(t.legacy);
    expect(await group.release()).toBe("released");
  } finally {
    await manual.close();
    await owner.close();
    await t.close();
  }
});

test("a startup observation cannot replace a later mixed publication or claim by itself", async () => {
  const t = await setup();
  expect(await t.publish()).toEqual(committed);
  const manual = createRoutedMainTabCheckpoint(t.dir, t.another);
  try {
    const root = await t.another.openFolderTab(0);
    expect(await manual.clear(allowed)).toEqual({
      status: "rejected",
      reason: "not-owned",
    });
    expect(await t.writer.clear(allowed)).toEqual(committed);
    const newer = await readFile(t.mixedPath);
    expect(
      (
        await manual.write(
          { tabs: [inputTab(root, "source")], activeIndex: 0 },
          allowed
        )
      ).status
    ).not.toBe("committed");
    expect(await readFile(t.mixedPath)).toEqual(newer);
  } finally {
    await manual.close();
    await t.close();
  }
});

test("a detected external change permanently retires a startup record even after the original bytes return", async () => {
  const t = await setup();
  try {
    expect(await t.publish()).toEqual(committed);
    const before = await readFile(t.mixedPath);
    const root = await t.another.openFolderTab(0);
    for (const replacement of [
      before.toString() + "\n",
      '{"version":42}',
      "{",
    ]) {
      const manual = createRoutedMainTabCheckpoint(t.dir, t.another);
      try {
        await t.mixed.read();
        await writeFile(t.mixedPath, replacement);
        const write = () =>
          manual.write(
            { tabs: [inputTab(root, "source")], activeIndex: 0 },
            allowed
          );
        expect((await write()).status).not.toBe("committed");
        expect(await readFile(t.mixedPath, "utf8")).toBe(replacement);
        await writeFile(t.mixedPath, before);
        expect((await write()).status).not.toBe("committed");
        expect(await readFile(t.mixedPath)).toEqual(before);
      } finally {
        await manual.close();
      }
    }
  } finally {
    await t.close();
  }
});

test("delivery observing a disk mismatch also revokes the startup writer's permission", async () => {
  const t = await setup();
  try {
    expect(await t.publish()).toEqual(committed);
    expect(
      await t.writer.prune(
        { handle: t.s.handle, documentId: t.s.documentId },
        allowed
      )
    ).toEqual(committed);
    const before = await readFile(t.mixedPath);
    const manual = createRoutedMainTabCheckpoint(t.dir, t.fresh);
    try {
      const r = await t.read();
      if (r.status !== "ready") throw Error(r.status);
      expect(r.verifyDelivery?.()).toBe(true);
      await writeFile(t.mixedPath, "{");
      expect(r.verifyDelivery?.()).toBe(false);
      await writeFile(t.mixedPath, before);
      expect(await r.release()).toBe("released");
      const a = await t.fresh.openFolderTab(0);
      expect(
        (await manual.write({ tabs: [inputTab(a)], activeIndex: 0 }, allowed))
          .status
      ).not.toBe("committed");
      expect(await readFile(t.mixedPath)).toEqual(before);
    } finally {
      await manual.close();
    }
  } finally {
    await t.close();
  }
});
