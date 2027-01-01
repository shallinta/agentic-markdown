import { expect, test } from "bun:test";
import { link, mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { dirname, join } from "node:path";

import { resolveMainTabBlockAnchor } from "./main-tab-anchor-worker-client";
import { createGuardedMixedMainTabCheckpoint } from "./main-tab-mixed-checkpoint";
import {
  createMixedMainTabGroupReader,
  prepareSteppedTabRecovery,
} from "./main-tab-mixed-group-recovery";
import { createMixedMainTabCheckpointMetadataStore } from "./main-tab-mixed-metadata-store";
import {
  fixture,
  inputTab,
  mixedTestSession,
} from "./main-tab-mixed-test-fixture";
import { encodeMainTabPosition } from "./main-tab-position-codec";
import { createMarkdownBlockAnchorProbe } from "./markdown-block-anchor-probe";

const current = () => true;
const geometry = { from: 1, offset: -2, ratio: 0.25 };
async function setup() {
  const f = await fixture();
  const extra = join(f.settingsDir, "..", "a.md");
  const choices: (string | null)[] = [f.explicitPath, extra];
  const counts = { reads: 0, picks: 0 };
  const writer = createGuardedMixedMainTabCheckpoint(f.settingsDir, f);
  const store = createMixedMainTabCheckpointMetadataStore(f.settingsDir);
  const fresh = mixedTestSession({
    ...f,
    pickFile: () => {
      counts.picks++;
      return Promise.resolve(choices.shift() ?? null);
    },
    onTiming(phase) {
      if (phase === "diskReadMs") counts.reads++;
    },
  });
  const path = join(f.settingsDir, "main-tab-session-mixed-checkpoint.json");
  const close = async () => {
    await writer.close();
    await store.close();
    await fresh.close();
    await f.close();
  };
  try {
    await writeFile(extra, "external");
    const first = await f.openExplicit();
    const second = await f.openExplicit(extra);
    const a = await f.openFolderTab(0);
    const b = await f.openFolderTab(1);
    const tabs = [
      inputTab(a, "source", true),
      { ...inputTab(first, "editing", true), viewport: geometry },
      inputTab(b),
      inputTab(second, "source"),
    ];
    expect(await writer.write({ tabs, activeIndex: 2 }, current)).toEqual({
      status: "committed",
    });
    const bytes = await readFile(path);
    const roots = [];
    for (const index of [1, 0] as const) {
      const root = await fresh.selectRoot(index);
      const proof = await fresh.roster.confirmExpansionIdentity(
        root.displayPath
      );
      if (!proof) throw Error("missing fixture identity");
      roots.push({
        root: root.handle,
        generation: root.generation,
        expectedRootId: proof.id,
      });
    }
    return {
      ...fresh,
      store,
      path,
      bytes,
      participants: roots,
      extra,
      choices,
      counts,
      close,
    };
  } catch (error) {
    await close();
    throw error;
  }
}

test("mixed recovery reads each same-name file once, preserves layout, checks delivery and releases all grants", async () => {
  const f = await setup();
  try {
    await writeFile(f.files[0], "new A");
    await writeFile(f.files[1], "new B");
    await writeFile(f.explicitPath, "new explicit");
    const reader = createMixedMainTabGroupReader(f);
    const input = f.participants.map((r) => ({ ...r }));
    const pending = reader.read(input, current);
    input[0].generation++;
    expect(await reader.read(f.participants, current)).toEqual({
      status: "busy",
    });
    const result = await pending;
    if (result.status !== "ready") throw Error(result.status);
    expect(result.tabs.map((t) => [t.snapshot.text, t.mode, t.pinned])).toEqual(
      [
        ["new A", "source", true],
        ["new explicit", "editing", true],
        ["new B", "editing", false],
        ["external", "source", false],
      ]
    );
    expect(result.tabs[1].viewport).toEqual(geometry);
    expect(result.activeIndex).toBe(2);
    expect(await result.revalidate()).toBe(true);
    expect(result.verifyDelivery()).toBe(true);
    expect(f.counts).toEqual({ reads: 4, picks: 2 });
    expect(f.documents.locations()).toHaveLength(4);
    await writeFile(f.files[1], "bad B");
    expect(result.verifyDelivery()).toBe(false);
    expect(await result.revalidate()).toBe(false);
    expect(await Promise.all([result.release(), result.release()])).toEqual([
      "released",
      "released",
    ]);
    expect(f.documents.locations()).toEqual([]);
    expect(f.store.hasOwnership()).toBe(false);
    expect(await readFile(f.path)).toEqual(f.bytes);
  } finally {
    await f.close();
  }
});

test("one explicit step per picker, no grants or reads until the last matching choice", async () => {
  const f = await setup();
  try {
    const signal = new AbortController().signal;
    expect(
      await prepareSteppedTabRecovery(f, [], current, signal)
    ).toBeUndefined();
    const session = await prepareSteppedTabRecovery(
      f,
      f.participants,
      current,
      signal
    );
    if (!session) throw Error("missing session");
    expect(f.counts.picks).toBe(0);
    f.choices.splice(0, 2, f.extra, null, f.files[0], f.extra, f.explicitPath);
    const pending = { status: "pending", selected: 1, total: 2 } as const;
    const first = session.select();
    expect(await session.select()).toEqual({ status: "busy" });
    expect(await first).toEqual(pending);
    expect(f.counts).toEqual({ picks: 1, reads: 0 });
    for (const reason of ["cancelled", "unavailable", "unavailable"] as const) {
      expect(await session.select()).toEqual({ ...pending, reason });
      expect(f.documents.locations()).toEqual([]);
    }
    expect(f.counts).toEqual({ picks: 4, reads: 0 });
    await writeFile(f.extra, "latest");
    const group = await session.select();
    if (group.status !== "ready") throw Error(group.status);
    expect(group.activeIndex).toBe(2);
    expect(
      group.tabs.map((t) => [t.snapshot.explicitStandalone, t.mode, t.pinned])
    ).toEqual([
      [false, "source", true],
      [true, "editing", true],
      [false, "editing", false],
      [true, "source", false],
    ]);
    expect(group.tabs[1].viewport).toEqual(geometry);
    expect(group.tabs[3].snapshot.text).toBe("latest");
    expect(await session.select()).toEqual({ status: "stale" });
    expect(await group.revalidate()).toBe(true);
    expect(f.counts).toEqual({ picks: 5, reads: 4 });
    expect(await group.release()).toBe("released");
    expect(f.documents.locations()).toEqual([]);
    expect(await readFile(f.path)).toEqual(f.bytes);
  } finally {
    await f.close();
  }
});

test("standalone-only recovery releases the earlier grant when a later file was replaced", async () => {
  const f = await setup();
  try {
    const saved = await f.store.read();
    if (saved.status !== "valid") throw Error("missing record");
    const tabs = saved.data.tabs.filter((row) => row.kind === "standalone");
    await writeFile(
      f.path,
      JSON.stringify({
        version: 1,
        data: { ...saved.data, tabs, activeIndex: 1 },
      })
    );
    f.choices.reverse();
    const session = await prepareSteppedTabRecovery(
      f,
      [],
      current,
      new AbortController().signal
    );
    if (!session) throw Error("missing session");
    expect((await session.select()).status).toBe("pending");
    await rename(f.extra, f.extra + ".old");
    await writeFile(f.extra, "different");
    expect(await session.select()).toEqual({ status: "unavailable" });
    expect(f.counts).toEqual({ picks: 2, reads: 1 });
    expect(f.documents.locations()).toEqual([]);
    await rename(f.extra + ".old", f.extra);
    f.choices.push(f.explicitPath, f.extra);
    const retry = await prepareSteppedTabRecovery(
      f,
      [],
      current,
      new AbortController().signal
    );
    if (!retry) throw Error("missing retry");
    expect((await retry.select()).status).toBe("pending");
    const group = await retry.select();
    if (group.status !== "ready") throw Error(group.status);
    expect(group.tabs).toHaveLength(2);
    expect(group.activeIndex).toBe(1);
    expect(await group.release()).toBe("released");
    expect(f.documents.locations()).toEqual([]);
  } finally {
    await f.close();
  }
});

for (const scenario of [
  "abort",
  "during",
  "checkpoint",
  "replace",
  "parent",
] as const)
  test("stepped recovery rejects stale choices: " + scenario, async () => {
    const f = await setup();
    try {
      const controller = new AbortController();
      const session = await prepareSteppedTabRecovery(
        f,
        f.participants,
        current,
        controller.signal
      );
      if (!session) throw Error("missing session");
      expect((await session.select()).status).toBe("pending");
      if (scenario === "abort") controller.abort();
      if (scenario === "checkpoint") await writeFile(f.path, "new record");
      if (scenario === "replace") {
        await rename(f.explicitPath, f.explicitPath + ".old");
        await writeFile(f.explicitPath, "different");
      }
      if (scenario === "parent") {
        const parent = dirname(f.explicitPath);
        await rename(parent, parent + ".old");
        await mkdir(parent);
        await link(join(parent + ".old", "a.md"), f.explicitPath);
      }
      const last = session.select();
      if (scenario === "during") controller.abort();
      expect((await last).status).toBe(
        ["replace", "parent"].includes(scenario) ? "unavailable" : "stale"
      );
      expect(await session.select()).toEqual({ status: "stale" });
      expect(f.counts.picks).toBe(
        ["checkpoint", "abort"].includes(scenario) ? 1 : 2
      );
      expect(f.counts.reads).toBe(0);
      expect(f.documents.locations()).toEqual([]);
      expect(await readFile(f.path, "utf8")).toBe(
        scenario === "checkpoint" ? "new record" : f.bytes.toString()
      );
    } finally {
      await f.close();
    }
  });

async function preparePositions(f: Awaited<ReturnType<typeof setup>>) {
  const saved = await f.store.read();
  if (saved.status !== "valid") throw Error("missing record");
  const original = "前段 😀\r\n\r\n## 目标\r\n\r\n后段";
  const shifted = "前插\r\n\r\n" + original;
  const removed = original.replace("## 目标\r\n\r\n", "");
  for (const [index, file] of [
    f.files[0],
    f.explicitPath,
    f.files[1],
  ].entries()) {
    const raw = index ? original : await readFile(file, "utf8");
    const probe = createMarkdownBlockAnchorProbe(raw);
    if (probe.status !== "ready") throw Error("missing parser");
    const position = encodeMainTabPosition(
      probe.capturePosition({
        from: index ? original.indexOf("##") : 0,
        offset: index - 4,
        ratio: index / 4,
      })
    );
    if (!position?.block) throw Error("missing anchor");
    saved.data.tabs[index].position = position;
  }
  await writeFile(f.explicitPath, removed);
  await writeFile(f.files[1], shifted);
  await writeFile(f.path, JSON.stringify({ version: 1, data: saved.data }));
  return { shifted, removed, original, bytes: await readFile(f.path) };
}

test("mixed viewports follow moved and deleted blocks, skip unchanged tabs and preserve display order", async () => {
  const f = await setup();
  try {
    const { shifted, removed, bytes } = await preparePositions(f);
    const order: string[] = [];
    const result = await createMixedMainTabGroupReader({
      ...f,
      resolveViewport(raw, position, signal) {
        order.push(raw);
        return resolveMainTabBlockAnchor(raw, position, signal);
      },
    }).read(f.participants, current);
    if (result.status !== "ready") throw Error(result.status);
    expect(order).toEqual([shifted, removed]);
    expect(result.tabs.map((t) => t.viewport)).toEqual([
      { from: 0, offset: -4, ratio: 0 },
      { from: removed.indexOf("后段"), offset: 0, ratio: 0.25 },
      { from: shifted.indexOf("##"), offset: -2, ratio: 0.5 },
      undefined,
    ]);
    expect(result.tabs.some((t) => "position" in t)).toBe(false);
    expect(f.counts.reads).toBe(4);
    expect(await result.revalidate()).toBe(true);
    expect(result.verifyDelivery()).toBe(true);
    expect(await result.release()).toBe("released");
    expect(await readFile(f.path)).toEqual(bytes);
  } finally {
    await f.close();
  }
});

test("failed parser and invalid geometry retain only each tab's saved coordinates", async () => {
  const f = await setup();
  try {
    const { shifted, original } = await preparePositions(f);
    const result = await createMixedMainTabGroupReader({
      ...f,
      resolveViewport(raw) {
        if (raw === shifted) throw Error("parser unavailable");
        return Promise.resolve({ ...geometry, ratio: 2 });
      },
    }).read(f.participants, current);
    if (result.status !== "ready") throw Error(result.status);
    expect(result.tabs.slice(1, 3).map((t) => t.viewport)).toEqual([
      { from: original.indexOf("##"), offset: -3, ratio: 0.25 },
      { from: original.indexOf("##"), offset: -2, ratio: 0.5 },
    ]);
    expect(await result.release()).toBe("released");
  } finally {
    await f.close();
  }
});

test("malformed parser fields fall back and later mutations cannot alter a resolved viewport", async () => {
  const f = await setup();
  try {
    const { shifted, original } = await preparePositions(f);
    const reply = Object.defineProperty({ ...geometry }, "block", {
      value: "private",
    });
    const result = await createMixedMainTabGroupReader({
      ...f,
      resolveViewport(raw) {
        if (raw === shifted)
          return Promise.resolve(
            Object.defineProperty({ ...geometry }, "from", {
              get() {
                throw Error("invalid response");
              },
            })
          );
        return Promise.resolve(reply);
      },
    }).read(f.participants, current);
    if (result.status !== "ready") throw Error(result.status);
    reply.from++;
    expect(result.tabs[1].viewport).toEqual(geometry);
    expect("block" in result.tabs[1].viewport!).toBe(false);
    expect(result.tabs[2].viewport).toEqual({
      from: original.indexOf("##"),
      offset: -2,
      ratio: 0.5,
    });
    expect(await result.release()).toBe("released");
  } finally {
    await f.close();
  }
});

for (const change of ["cancel", "peer", "record"] as const) {
  test(
    "mixed viewport resolution rejects a stale group and cleans all grants: " +
      change,
    async () => {
      const f = await setup();
      const abort = new AbortController();
      try {
        const { bytes } = await preparePositions(f);
        let interrupted = false;
        const result = await createMixedMainTabGroupReader({
          ...f,
          async resolveViewport(_raw, _position, signal) {
            if (change === "cancel") {
              signal?.addEventListener("abort", () => {
                interrupted = true;
              });
              abort.abort();
            } else if (change === "peer") await writeFile(f.extra, "late edit");
            else await writeFile(f.path, "{}");
            return geometry;
          },
        }).read(f.participants, current, abort.signal);
        expect(result.status).toBe("stale");
        expect(interrupted).toBe(change === "cancel");
        expect(f.documents.locations()).toHaveLength(0);
        expect(await readFile(f.path)).toEqual(
          change === "record" ? Buffer.from("{}") : bytes
        );
      } finally {
        await f.close();
      }
    }
  );
}

test("missing roots trigger no picker; cancellation of the second selection leaves unrelated documents open and permits retry", async () => {
  const f = await setup();
  try {
    const reader = createMixedMainTabGroupReader(f);
    expect(await reader.read(f.participants.slice(1), current)).toEqual({
      status: "unavailable",
    });
    expect(f.counts.picks).toBe(0);
    const path = join(f.settingsDir, "..", "unrelated.md");
    await writeFile(path, "unrelated");
    f.choices.unshift(path);
    const ordinary = await f.openExplicit(path);
    f.choices[1] = null;
    expect(await reader.read(f.participants, current)).toEqual({
      status: "cancelled",
    });
    expect(f.documents.locations().map((d) => d.handle)).toEqual([
      ordinary.handle,
    ]);
    f.choices.push(f.explicitPath, f.extra);
    const retry = await reader.read(f.participants, current);
    if (retry.status !== "ready") throw Error(retry.status);
    expect(await retry.release()).toBe("released");
    expect(f.documents.locations().map((d) => d.handle)).toEqual([
      ordinary.handle,
    ]);
  } finally {
    await f.close();
  }
});

for (const failure of [
  "abort",
  "checkpoint",
  "rewrite",
  "failed release",
] as const) {
  test(
    "mixed recovery cleans up the entire set after late " + failure,
    async () => {
      const f = await setup();
      const controller = new AbortController();
      let opens = 0,
        releases = 0;
      try {
        const reader = createMixedMainTabGroupReader({
          ...f,
          documents: {
            ...f.documents,
            async release(req) {
              releases++;
              const result = await f.documents.release(req);
              if (failure === "failed release" && releases === 1)
                throw Error("lost receipt");
              return result;
            },
          },
          workspace: {
            ...f.workspace,
            async openMainTabCandidate(input, proof) {
              const response = await f.workspace.openMainTabCandidate(
                input,
                proof
              );
              if (++opens === 2) {
                if (failure === "checkpoint")
                  await writeFile(
                    f.path,
                    Buffer.concat([f.bytes, Buffer.from(" ")])
                  );
                else if (failure === "rewrite")
                  await writeFile(f.explicitPath, "changed during open");
                else controller.abort();
              }
              return response;
            },
          },
        });
        const result = await reader.read(
          f.participants,
          current,
          controller.signal
        );
        expect(opens).toBe(2);
        expect(result.status).toBe(
          failure === "failed release" ? "unknown" : "stale"
        );
        expect(releases).toBe(4);
        expect(f.documents.locations()).toEqual([]);
        expect(await readFile(f.path)).toEqual(
          failure === "checkpoint"
            ? Buffer.concat([f.bytes, Buffer.from(" ")])
            : f.bytes
        );
      } finally {
        await f.close();
      }
    }
  );
}

for (const damaged of ["standalone", "root"]) {
  test(
    "lost " +
      damaged +
      " request id still releases the exact newly acquired grant",
    async () => {
      const f = await setup();
      try {
        const reader = createMixedMainTabGroupReader({
          ...f,
          documents: {
            ...f.documents,
            async selectForRecovery(...args) {
              const reply = await f.documents.selectForRecovery(...args);
              return damaged === "standalone"
                ? { ...reply, requestId: "" }
                : reply;
            },
          },
          workspace: {
            ...f.workspace,
            async openMainTabCandidate(...args) {
              const reply = await f.workspace.openMainTabCandidate(...args);
              return damaged === "root" ? { ...reply, requestId: "" } : reply;
            },
          },
        });
        expect(await reader.read(f.participants, current)).toEqual({
          status: "unknown",
        });
        expect(f.documents.locations()).toEqual([]);
        expect(f.counts.reads).toBe(damaged === "root" ? 3 : 1);
      } finally {
        await f.close();
      }
    }
  );
}

test("an invalidated record during final verification cannot produce a ready group", async () => {
  const f = await setup();
  try {
    const reader = createMixedMainTabGroupReader({
      ...f,
      documents: {
        ...f.documents,
        async verifyRecoverySnapshots(snapshots, check) {
          const ok = await f.documents.verifyRecoverySnapshots(
            snapshots,
            check
          );
          if (snapshots.length === 4) await writeFile(f.path, "{}");
          return ok;
        },
      },
    });
    expect(await reader.read(f.participants, current)).toEqual({
      status: "stale",
    });
    expect(f.documents.locations()).toEqual([]);
    expect(await readFile(f.path, "utf8")).toBe("{}");
  } finally {
    await f.close();
  }
});
