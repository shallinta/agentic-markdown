import { join } from "node:path";

import { createSettingsStore } from "@agentic-markdown/shared/server";

import { isSourceWrappingRequest as isBooleanPreference } from "../shared/source-wrapping";

export function createFenceNumberSettings(
  directory: string,
  publish: (enabled: boolean) => void
) {
  const store = createSettingsStore(
    join(directory, "fence-line-numbers.json"),
    (value) => ({ enabled: isBooleanPreference(value) && value.enabled }),
    { maxBytes: 1024, validateData: isBooleanPreference }
  );

  return {
    async get() {
      const result = await store.readPersisted();
      if (result.status !== "missing" && result.status !== "valid")
        throw Error("FENCE_NUMBERS_UNAVAILABLE");
      const enabled = result.status === "valid" && result.data.enabled;
      publish(enabled);
      return enabled;
    },
    async set(enabled: boolean) {
      if (typeof enabled !== "boolean") throw Error("Invalid preference");
      await store.update(() => ({ enabled }));
      publish(enabled);
    },
  };
}
