import {
  createMixedMainTabGroupReader,
  prepareSteppedTabRecovery,
} from "./main-tab-mixed-group-recovery";
import { createMixedMainTabCheckpointMetadataStore } from "./main-tab-mixed-metadata-store";
import { deliveredMixedRecord } from "./main-tab-recovery-record";

type Dependencies = Omit<
  Parameters<typeof prepareSteppedTabRecovery>[0],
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
    prepare(
      roots: Parameters<typeof prepareSteppedTabRecovery>[1],
      current: () => boolean,
      signal: AbortSignal
    ) {
      return prepareSteppedTabRecovery(
        { ...dependencies, store },
        roots,
        current,
        signal
      );
    },
    async read(
      current: () => boolean,
      signal: AbortSignal,
      roots: Parameters<
        ReturnType<typeof createMixedMainTabGroupReader>["read"]
      >[0] = []
    ) {
      const record = await store.readObserved();
      if (
        record.status !== "valid" ||
        record.data.tabs.filter((row) => row.kind === "standalone").length !==
          1 ||
        (record.data.tabs.length === 1) !== (roots.length === 0) ||
        signal.aborted ||
        !current() ||
        !record.exactCurrent()
      )
        return { status: "unavailable" } as const;
      const reader = createMixedMainTabGroupReader({
        ...dependencies,
        store: { readObserved: () => Promise.resolve(record) },
      });
      const group = await reader.read(roots, current, signal);
      if (group.status !== "ready") return group;
      const ownership = deliveredMixedRecord(
        record,
        group.tabs.map((item) => item.snapshot)
      );
      if (roots.length)
        return {
          ...group,
          standaloneIndex: record.data.tabs.findIndex(
            (row) => row.kind === "standalone"
          ),
          ownership,
        };
      const item = group.tabs[0];
      return {
        status: "ready" as const,
        ...item,
        ownership,
        current: () => group.current(),
        verifyDelivery: () => group.verifyDelivery(),
        release: () => group.release(),
      };
    },
  };
}
