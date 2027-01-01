import { createMixedMainTabGroupReader } from "./main-tab-mixed-group-recovery";
import { createMixedMainTabCheckpointMetadataStore } from "./main-tab-mixed-metadata-store";
import { deliveredMixedRecord } from "./main-tab-recovery-record";

type Dependencies = Omit<
  Parameters<typeof createMixedMainTabGroupReader>[0],
  "store"
>;

/** One explicit click authorizes exactly one picker. Validate the original
 * record before allowing the general reader to ask for any grants. */
export function createIndependentTabReader(
  directory: string,
  dependencies: Dependencies
) {
  const store = createMixedMainTabCheckpointMetadataStore(directory);
  return {
    close: () => store.close(),
    async read(current: () => boolean, signal: AbortSignal) {
      const record = await store.readObserved();
      if (
        record.status !== "valid" ||
        record.data.tabs.length !== 1 ||
        record.data.tabs[0].kind !== "standalone" ||
        signal.aborted ||
        !current() ||
        !record.exactCurrent()
      )
        return { status: "unavailable" } as const;
      const reader = createMixedMainTabGroupReader({
        ...dependencies,
        store: { readObserved: () => Promise.resolve(record) },
      });
      const group = await reader.read([], current, signal);
      if (group.status !== "ready") return group;
      const item = group.tabs[0];
      return {
        status: "ready" as const,
        ...item,
        ownership: deliveredMixedRecord(record, [item.snapshot]),
        current: () => group.current(),
        verifyDelivery: () => group.verifyDelivery(),
        release: () => group.release(),
      };
    },
  };
}
