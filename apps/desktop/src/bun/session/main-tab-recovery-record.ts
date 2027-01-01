import { resolve } from "node:path";

import type { MainTabSourceInput } from "../../shared/main-tab-checkpoint";

import {
  checkpointPublicationGuard,
  createMainTabCheckpointMetadataStore,
  type MainTabMetadataObservation,
  type PositionedMainTabSessionMetadata,
} from "./main-tab-metadata";
import {
  createMixedMainTabCheckpointMetadataStore,
  type MixedObservation,
} from "./main-tab-mixed-metadata-store";

const records = new WeakMap<object, MixedObservation>();
type Identity = Pick<
  MainTabSourceInput,
  "handle" | "documentId" | "revision" | "hash"
>;
const deliveries = new WeakMap<object, Identity[]>();
export type RecoveryReceipt =
  MainTabMetadataObservation | { status: "mixed-delivery" };

/** The RPC never serializes this receipt. Only the grants actually handed
 * to this window may subsequently take ownership of the saved session. */
export function deliveredMixedRecord(
  record: MixedObservation,
  snapshots: readonly Identity[]
) {
  const receipt = { status: "mixed-delivery" } as const;
  records.set(receipt, record);
  rememberDelivery(receipt, snapshots);
  return receipt;
}
function rememberDelivery(receipt: object, snapshots: readonly Identity[]) {
  deliveries.set(
    receipt,
    snapshots.map(({ handle, documentId, revision, hash }) => ({
      handle,
      documentId,
      revision,
      hash,
    }))
  );
}
export function mixedRecoveryRecord(
  observation: RecoveryReceipt,
  sources?: readonly MainTabSourceInput[]
) {
  const record = records.get(observation);
  if (!record)
    return observation.status === "mixed-delivery" ? false : undefined;
  const expected = deliveries.get(observation);
  if (
    !expected ||
    expected.length !== sources?.length ||
    expected.some(({ handle, documentId, revision, hash }, i) => {
      const tab = sources[i];
      return (
        tab.handle !== handle ||
        tab.documentId !== documentId ||
        tab.revision !== revision ||
        tab.hash !== hash
      );
    })
  )
    return false;
  return record;
}

/** Only directory-only groups can go through the directory recovery protocol. */
export function createDirectoryRecoveryStore(directory: string) {
  const legacy = createMainTabCheckpointMetadataStore(directory);
  const mixed = createMixedMainTabCheckpointMetadataStore(directory);
  const path = resolve(directory, "main-tab-session-mixed-checkpoint.json");
  const missing = new WeakMap<object, () => boolean>();
  return {
    delivered(
      observation: MainTabMetadataObservation,
      snapshots: readonly Identity[]
    ) {
      if (records.has(observation) && !deliveries.has(observation))
        rememberDelivery(observation, snapshots);
      return observation;
    },
    async readObserved(): Promise<MainTabMetadataObservation> {
      const record = await mixed.readObserved();
      if (record.status === "missing") {
        const absent = checkpointPublicationGuard(undefined, path, () => true);
        const old = await legacy.readObserved();
        if (!absent()) return { status: "stale" };
        if (old.status === "valid") missing.set(old, absent);
        return old;
      }
      if (record.status !== "valid") return record;
      if (!record.exactCurrent()) return { status: "stale" };
      const { activeIndex, tabs } = record.data;
      const positioned: PositionedMainTabSessionMetadata = {
        schemaVersion: 2,
        activeIndex,
        tabs: [],
      };
      for (const row of tabs) {
        if (row.kind !== "root") return { status: "invalid" };
        const { rootId, relativePath, fingerprint, pinned, mode, position } =
          row;
        positioned.tabs.push({
          rootId,
          relativePath,
          fingerprint,
          pinned,
          mode,
          ...(position ? { position } : {}),
        });
      }
      const data = {
        activeIndex,
        tabs: positioned.tabs.map(
          ({ rootId, relativePath, fingerprint, pinned, mode }) => ({
            rootId,
            relativePath,
            fingerprint,
            pinned,
            mode,
          })
        ),
      };
      const observation = {
        status: "valid" as const,
        data,
        positioned,
        current: record.current,
      };
      records.set(observation, record);
      return observation;
    },
    sameObservation(
      a: MainTabMetadataObservation,
      b: MainTabMetadataObservation
    ) {
      const one = records.get(a),
        two = records.get(b);
      if (one || two)
        return !!one && !!two && one.exactCurrent() && two.exactCurrent();
      return legacy.sameObservation(a, b);
    },
    exactCurrent(observation: MainTabMetadataObservation) {
      const record = records.get(observation);
      return record
        ? record.exactCurrent()
        : legacy.exactCurrent(observation) &&
            missing.get(observation)?.() === true;
    },
    async close() {
      await Promise.all([legacy.close(), mixed.close()]);
    },
  };
}
