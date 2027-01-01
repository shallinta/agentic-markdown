import { expect, test } from "bun:test";
import { readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";

import type { DocumentSnapshot } from "../../shared/documents";

import { resolveMixedMainTabCandidates as resolve } from "./main-tab-mixed-candidates";
import { createGuardedMixedMainTabCheckpoint } from "./main-tab-mixed-checkpoint";
import { createMixedMainTabCheckpointMetadataStore } from "./main-tab-mixed-metadata-store";
import {
  fixture,
  inputTab,
  mixedTestSession,
  request,
  text,
} from "./main-tab-mixed-test-fixture";

const identity = ({
  handle,
  documentId,
  revision,
  hash,
}: DocumentSnapshot) => ({ handle, documentId, revision, hash });
const viewport = { from: 1, offset: -3.5, ratio: 0.25 };

async function setup() {
  const f = await fixture();
  const writer = createGuardedMixedMainTabCheckpoint(f.settingsDir, f);
  const store = createMixedMainTabCheckpointMetadataStore(f.settingsDir);
  const other = mixedTestSession(f);
  const path = join(f.settingsDir, "main-tab-session-mixed-checkpoint.json");
  async function close() {
    await store.close();
    await writer.close();
    await other.close();
    await f.close();
  }
  try {
    const extra = join(f.settingsDir, "..", "a.md");
    await writeFile(extra, text);
    const original = await f.openExplicit();
    const second = await f.openExplicit(extra);
    const a = await f.openFolderTab(0);
    const b = await f.openFolderTab(1);
    const tabs = [
      inputTab(a, "source", true),
      { ...inputTab(original, "editing", true), viewport },
      inputTab(b),
      inputTab(second, "source"),
    ];
    expect(await writer.write({ tabs, activeIndex: 2 }, () => true)).toEqual({
      status: "committed",
    });
    const bytes = await readFile(path);
    const freshSecond = await other.openExplicit(extra);
    const fresh = await other.openExplicit();
    const roots = [];
    for (const index of [1, 0] as const) {
      const root = await other.selectRoot(index);
      const proof = await other.roster.confirmExpansionIdentity(
        root.displayPath
      );
      if (!proof) throw Error("missing fixture root");
      roots.push({
        root: root.handle,
        generation: root.generation,
        expectedRootId: proof.id,
      });
    }
    const standalone = [identity(freshSecond), identity(fresh)];
    return {
      f,
      ...other,
      store,
      path,
      bytes,
      input: { roots, standalone },
      close,
    };
  } catch (error) {
    await close();
    throw error;
  }
}

test("fresh grants in reverse order resolve mixed rows, never open documents or claim the slot", async () => {
  const s = await setup();
  try {
    const before = s.documents.locations();
    const { roots, standalone } = s.input;
    const mutable = {
      roots: roots.map((r) => ({ ...r })),
      standalone: standalone.map((t) => ({ ...t })),
    };
    const pending = resolve(s, mutable);
    mutable.roots[0].generation++;
    mutable.standalone[0].revision++;
    const result = await pending;
    if (result.status !== "ready") throw Error(result.status);
    expect(result.current()).toBe(true);
    expect(result.activeIndex).toBe(2);
    expect(result.tabs).toMatchObject([
      { kind: "root", root: roots[1].root, mode: "source", pinned: true },
      {
        kind: "standalone",
        identity: standalone[1],
        mode: "editing",
        pinned: true,
        position: viewport,
      },
      { kind: "root", root: roots[0].root, mode: "editing", pinned: false },
      {
        kind: "standalone",
        identity: standalone[0],
        mode: "source",
        pinned: false,
      },
    ]);
    expect(JSON.stringify(result.tabs)).not.toContain("a.md");
    expect(s.documents.locations()).toEqual(before);
    expect(s.store.hasOwnership()).toBe(false);
    expect(await readFile(s.path)).toEqual(s.bytes);
    await s.documents.release({ ...request(), handle: standalone[0].handle });
    expect(result.current()).toBe(false);
  } finally {
    await s.close();
  }
});

test("incomplete, wrong, duplicate or expired authorizations never return partial candidates", async () => {
  const s = await setup();
  try {
    const { roots, standalone } = s.input;
    for (const input of [
      { roots: roots.slice(1), standalone },
      { roots, standalone: standalone.slice(1) },
      { roots: [roots[0], roots[0]], standalone },
      { roots, standalone: [standalone[0], standalone[0]] },
      {
        roots: roots.map((r, i) => ({
          ...r,
          expectedRootId: roots[1 - i].expectedRootId,
        })),
        standalone,
      },
      {
        roots,
        standalone: standalone.map((t) => ({ ...t, revision: t.revision + 1 })),
      },
      {
        roots: roots.map((r) => ({ ...r, generation: r.generation + 1 })),
        standalone,
      },
    ])
      expect((await resolve(s, input)).status).not.toBe("ready");
    const controller = new AbortController();
    const pending = resolve(s, s.input, controller.signal);
    controller.abort();
    expect(await pending).toEqual({ status: "stale" });
    const changed = s.f.explicitPath;
    await rename(changed, changed + ".old");
    await writeFile(changed, text);
    expect(await resolve(s, s.input)).toEqual({ status: "unavailable" });
    expect(await readFile(s.path)).toEqual(s.bytes);
  } finally {
    await s.close();
  }
});

test("only matching explicit grants suffice for a standalone-only session", async () => {
  const f = await fixture();
  const writer = createGuardedMixedMainTabCheckpoint(f.settingsDir, f);
  const store = createMixedMainTabCheckpointMetadataStore(f.settingsDir);
  const other = mixedTestSession(f);
  try {
    const first = await f.openExplicit();
    expect(
      await writer.write(
        { tabs: [inputTab(first)], activeIndex: 0 },
        () => true
      )
    ).toEqual({ status: "committed" });
    const wrong = await other.openExplicit(f.files[0]);
    const scoped = await other.openFolderTab(0);
    for (const rejected of [wrong, scoped, first]) {
      expect(
        await resolve(
          { ...other, store },
          { roots: [], standalone: [identity(rejected)] }
        )
      ).toEqual({ status: "unavailable" });
    }
    const fresh = await other.openExplicit();
    const input = { roots: [], standalone: [identity(fresh)] };
    expect(await resolve({ ...other, store }, input)).toMatchObject({
      status: "ready",
      activeIndex: 0,
      tabs: [{ kind: "standalone", identity: identity(fresh) }],
    });
    expect(
      await store.write(
        { schemaVersion: 3, tabs: [], activeIndex: null },
        () => true
      )
    ).toEqual({ status: "committed" });
    expect(await resolve({ ...other, store }, input)).toEqual({
      status: "unavailable",
    });
  } finally {
    await store.close();
    await writer.close();
    await other.close();
    await f.close();
  }
});

test("a competing external write with equivalent JSON invalidates the entire handoff", async () => {
  const s = await setup();
  try {
    const next = Buffer.concat([s.bytes, Buffer.from(" ")]);
    const roster = {
      async confirmExpansionIdentity(path: string) {
        const proof = await s.roster.confirmExpansionIdentity(path);
        await writeFile(s.path, next);
        return proof;
      },
    };
    expect(await resolve({ ...s, roster }, s.input)).toEqual({
      status: "stale",
    });
    expect(await readFile(s.path)).toEqual(next);
    const current = await resolve(s, s.input);
    if (current.status !== "ready") throw Error(current.status);
    await writeFile(s.path, s.bytes);
    expect(current.current()).toBe(false);
    await writeFile(s.path, next);
    expect(current.current()).toBe(false);
  } finally {
    await s.close();
  }
});

test("a queued writer invalidates both delivered and pending reads before publication", async () => {
  const s = await setup();
  const competitor = createMixedMainTabCheckpointMetadataStore(s.settingsDir);
  try {
    const result = await resolve(s, s.input);
    if (result.status !== "ready") throw Error(result.status);
    const pending = s.store.readObserved();
    const clearing = competitor.write(
      { schemaVersion: 3, tabs: [], activeIndex: null },
      () => true
    );
    expect(result.current()).toBe(false);
    const prior = await pending;
    if (prior.status !== "valid") throw Error(prior.status);
    expect(prior.current()).toBe(false);
    expect(await clearing).toEqual({ status: "committed" });
    expect(await resolve(s, s.input)).toEqual({ status: "unavailable" });
  } finally {
    await competitor.close();
    await s.close();
  }
});

test("another store rewriting the original bytes cannot revive old candidates", async () => {
  const s = await setup();
  const competitor = createMixedMainTabCheckpointMetadataStore(s.settingsDir);
  try {
    const result = await resolve(s, s.input);
    const saved = await s.store.read();
    if (result.status !== "ready" || saved.status !== "valid")
      throw Error("missing session");
    for (const activeIndex of [1, 2]) {
      expect(
        await competitor.write({ ...saved.data, activeIndex }, () => true)
      ).toEqual({ status: "committed" });
    }
    expect(await readFile(s.path)).toEqual(s.bytes);
    expect(result.current()).toBe(false);
    const latest = await resolve(s, s.input);
    if (latest.status !== "ready") throw Error(latest.status);
    await s.store.close();
    expect(latest.current()).toBe(false);
  } finally {
    await competitor.close();
    await s.close();
  }
});
