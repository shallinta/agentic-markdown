import { expect, test } from "bun:test";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { createGuardedMixedMainTabCheckpoint } from "./main-tab-mixed-checkpoint";
import { createMixedMainTabGroupReader } from "./main-tab-mixed-group-recovery";
import { createMixedMainTabCheckpointMetadataStore } from "./main-tab-mixed-metadata-store";
import {
  fixture,
  inputTab,
  mixedTestSession,
} from "./main-tab-mixed-test-fixture";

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
    expect(result.tabs[1].position).toEqual(geometry);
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
