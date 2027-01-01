import { expect, test } from "bun:test";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { createFenceNumberSettings } from "./fence-number-settings";

test("numbers default off, persist independently and reject changes to unrecognized records", async () => {
  const directory = await mkdtemp(join(tmpdir(), "fence-numbers-"));
  const path = join(directory, "fence-line-numbers.json");
  const events: boolean[] = [];
  const create = () =>
    createFenceNumberSettings(directory, (enabled) => events.push(enabled));
  try {
    const store = create();
    expect(await store.get()).toBe(false);
    expect(await Bun.file(path).exists()).toBe(false);
    await store.set(true);
    expect(await create().get()).toBe(true);
    await store.set(false);
    expect(await create().get()).toBe(false);
    for (const input of [
      '{"version":2,"data":{"enabled":true}}',
      '{"enabled":true,"extra":false}',
      '{"enabled":false,"enabled":true}',
      '{"enabled":"true"}',
      " ".repeat(1025),
    ]) {
      await writeFile(path, input);
      expect(await store.get().catch(() => "rejected")).toBe("rejected");
      expect(await store.set(true).catch(() => "rejected")).toBe("rejected");
      expect(await readFile(path, "utf8")).toBe(input);
    }
    expect(events).toEqual([false, true, true, false, false]);
  } finally {
    await rm(directory, { recursive: true, force: true });
  }
});
