import { expect, test } from "bun:test";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

import { validRootRosterResponse } from "../../shared/root-roster";
import { createRootRosterService } from "../workspace/root-roster-service";

import { fixture, inputTab } from "./main-tab-mixed-test-fixture";
import { createRoutedMainTabCheckpoint } from "./main-tab-routed-checkpoint";

const list = { protocolVersion: 1, op: "list" } as const;
const path = (dir: string) =>
  join(dir, "main-tab-session-mixed-checkpoint.json");
const service = (dir: string, enabled = () => true) =>
  createRootRosterService(
    dir,
    () => false,
    () => undefined,
    undefined,
    undefined,
    enabled
  );

test("only pending IDs and counts cross the boundary as same-name roots are selected in reverse", async () => {
  const f = await fixture();
  const writer = createRoutedMainTabCheckpoint(f.settingsDir, f);
  const roster = service(f.settingsDir);
  try {
    const first = await f.openFolderTab(0);
    const explicit = await f.openExplicit();
    const second = await f.openFolderTab(1);
    expect(
      await writer.write(
        {
          tabs: [inputTab(first), inputTab(explicit), inputTab(second)],
          activeIndex: 1,
        },
        () => true
      )
    ).toEqual({ status: "committed" });
    const before = await readFile(path(f.settingsDir));
    const response = await roster.request(list);
    const ids = response.pending.map((row) => row.id);
    expect(ids).toHaveLength(2);
    const counts = { rootCount: 2, standaloneCount: 1 };
    expect(response.sessionHint).toEqual({ ...counts, pendingRootIds: ids });
    expect(validRootRosterResponse(response)).toBe(true);
    expect(JSON.stringify(response)).not.toContain("a.md");
    roster.committed({ paths: [f.roots[1]], selectedPath: f.roots[1] });
    const partial = await roster.request(list);
    expect(partial.sessionHint).toEqual({
      ...counts,
      pendingRootIds: response.pending
        .filter((row) => row.path === f.roots[0])
        .map((row) => row.id),
    });
    expect(validRootRosterResponse(partial)).toBe(true);
    roster.committed({ paths: f.roots, selectedPath: f.roots[0] });
    const complete = await roster.request(list);
    expect(complete.sessionHint).toEqual({ ...counts, pendingRootIds: [] });
    expect(validRootRosterResponse(complete)).toBe(true);
    expect(await readFile(path(f.settingsDir))).toEqual(before);
    const conflicting = before
      .toString()
      .replace(/"fingerprint":\s*"[^"]+"/g, '"fingerprint": "1:2:3"');
    expect(conflicting).not.toEqual(before.toString());
    await writeFile(path(f.settingsDir), conflicting);
    expect((await roster.request(list)).sessionHint).toBeUndefined();
    expect(await readFile(path(f.settingsDir), "utf8")).toBe(conflicting);
  } finally {
    await roster.close();
    await writer.close();
    await f.close();
  }
});

test("no progress is inferred for forgotten roots, disabled clients or interrupted reads", async () => {
  const f = await fixture();
  const writer = createRoutedMainTabCheckpoint(f.settingsDir, f);
  let calls = 0;
  const roster = service(f.settingsDir, () => {
    calls++;
    if (calls === 5) throw Error("window removed");
    return calls !== 2;
  });
  try {
    const folder = await f.openFolderTab(0);
    const explicit = await f.openExplicit();
    expect(
      await writer.write(
        { tabs: [inputTab(explicit), inputTab(folder)], activeIndex: 0 },
        () => true
      )
    ).toEqual({ status: "committed" });
    expect((await f.roster.request(list)).sessionHint).toBeUndefined();
    expect((await roster.request(list)).sessionHint).toBeUndefined();
    const unavailable = await roster.request(list);
    expect(unavailable.sessionHint).toBeUndefined();
    expect(unavailable.pending).toHaveLength(1);
    const { pending, sessionHint } = await roster.request(list);
    expect(sessionHint?.rootCount).toBe(1);
    const removed = await roster.request({
      ...list,
      op: "remove",
      id: pending[0].id,
    });
    expect(removed.pending).toEqual([]);
    expect(removed.sessionHint).toBeUndefined();
    expect((await roster.request(list)).sessionHint).toBeUndefined();
  } finally {
    await roster.close();
    await writer.close();
    await f.close();
  }
});

test("standalone-only sessions need no directory, absent or invalid records never block the roster", async () => {
  const f = await fixture();
  const writer = createRoutedMainTabCheckpoint(f.settingsDir, f);
  const roster = service(f.settingsDir);
  try {
    const blank = { protocolVersion: 1, pending: [], readOnly: false } as const;
    expect(await roster.request(list)).toEqual(blank);
    const explicit = await f.openExplicit();
    expect(
      await writer.write(
        { tabs: [inputTab(explicit)], activeIndex: 0 },
        () => true
      )
    ).toEqual({ status: "committed" });
    expect(await roster.request(list)).toEqual({
      ...blank,
      sessionHint: { rootCount: 0, standaloneCount: 1, pendingRootIds: [] },
    });
    for (const bytes of [
      "{",
      '{"version":50}',
      '{"version":1,"data":{"schemaVersion":3,"tabs":[],"activeIndex":null}}',
    ]) {
      await writeFile(path(f.settingsDir), bytes);
      expect(await roster.request(list)).toEqual(blank);
      expect(await readFile(path(f.settingsDir), "utf8")).toBe(bytes);
    }
  } finally {
    await roster.close();
    await writer.close();
    await f.close();
  }
});

test("unexpected fields, unrelated IDs and inconsistent counts are rejected", () => {
  const id = crypto.randomUUID();
  const hint = { rootCount: 2, standaloneCount: 1, pendingRootIds: [id] };
  const response = {
    protocolVersion: 1,
    pending: [{ id, name: "dir", path: "/dir" }],
    readOnly: false,
    sessionHint: hint,
  };
  expect(validRootRosterResponse(response)).toBe(true);
  for (const invalid of [
    { path: "/x" },
    { rootCount: 0 },
    { rootCount: 33 },
    { standaloneCount: 63 },
    { standaloneCount: 0 },
    { rootCount: 1.5 },
    { pendingRootIds: [id, id] },
    { pendingRootIds: [crypto.randomUUID()] },
  ]) {
    expect(
      validRootRosterResponse({
        ...response,
        sessionHint: { ...hint, ...invalid },
      })
    ).toBe(false);
  }
  expect(validRootRosterResponse({ ...response, readOnly: true })).toBe(false);
});
