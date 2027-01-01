import { resolve } from "node:path";

import { createSettingsStore } from "@agentic-markdown/shared/server";

import {
  MAIN_TAB_METADATA_MAX_BYTES,
  checkpointPublicationGuard,
  type MainTabMetadataWrite,
} from "./main-tab-metadata";
import {
  copyMixedMainTabMetadata,
  decodeMixedMainTabMetadata,
  type MixedMainTabMetadata,
} from "./main-tab-mixed-metadata";

type ReadFailure =
  | "legacy"
  | "future"
  | "corrupt"
  | "too-large"
  | "io"
  | "closed"
  | "queue-full";
type MixedMainTabMetadataRead =
  | { status: "valid"; data: MixedMainTabMetadata }
  | { status: "missing" | ReadFailure };

// Same-process writes to one fixed slot retire older ownership, including ABA.
const slotObservations = new Map<
  string,
  {
    token: object;
    readEpoch: object;
    stores: number;
    tail: Promise<unknown>;
    bytes?: string;
  }
>();

// A receipt is process-local and unforgeable by a serialized RPC payload.
const witnesses = new WeakMap<
  object,
  {
    path: string;
    bytes: string;
    token: object;
    exactCurrent(): boolean;
  }
>();

export type MixedObservation = Extract<
  Awaited<ReturnType<ReturnType<typeof createMixedStore>["readObserved"]>>,
  { status: "valid" }
>;

/** Isolated probe only. The ordinary checkpoint file is not a source for this store. */
export function createMixedMainTabMetadataStore(isolatedDir: string) {
  const store = createMixedStore(
    resolve(isolatedDir, "main-tab-session-mixed-probe.json")
  );
  return {
    read: () => store.read(),
    close: () => store.close(),
    write: (value: unknown, current: () => boolean) =>
      store.write(value, current),
  };
}

/** Dedicated production slot for mixed sessions. */
export function createMixedMainTabCheckpointMetadataStore(dataDir: string) {
  const store = createMixedStore(
    resolve(dataDir, "main-tab-session-mixed-checkpoint.json")
  );
  const empty: MixedMainTabMetadata = {
    schemaVersion: 3,
    tabs: [],
    activeIndex: null,
  };
  return {
    ...store,
    pruneOwned(index: number, current: () => boolean) {
      return store.write(empty, current, (previous, owned) => {
        if (
          !owned ||
          !previous ||
          !Number.isSafeInteger(index) ||
          index < 0 ||
          index >= previous.tabs.length
        )
          return;
        const tabs = previous.tabs.filter((_row, at) => at !== index);
        const active = previous.activeIndex;
        const activeIndex = !tabs.length
          ? null
          : active === null
            ? 0
            : active > index
              ? active - 1
              : active === index
                ? Math.min(index, tabs.length - 1)
                : active;
        return { schemaVersion: 3, tabs, activeIndex };
      });
    },
    clearOwned(current: () => boolean) {
      return store.write(empty, current, (_previous, owned) =>
        owned ? empty : undefined
      );
    },
  };
}

function createMixedStore(path: string) {
  const observation = slotObservations.get(path) ?? {
    token: {},
    readEpoch: {},
    stores: 0,
    bytes: undefined,
    tail: Promise.resolve(),
  };
  observation.stores++;
  slotObservations.set(path, observation);
  // Retire all earlier witnesses on an observed external change, even if
  // another process subsequently restores byte-for-byte identical content.
  function noteBytes(bytes: string | undefined) {
    if (observation.bytes !== undefined && observation.bytes !== bytes)
      observation.token = {};
    observation.bytes = bytes;
  }
  let owner: { bytes: string; token: object } | undefined;
  const store = createSettingsStore<unknown>(path, (value) => value, {
    maxBytes: MAIN_TAB_METADATA_MAX_BYTES,
    // Classify future bodies separately while still refusing them in the update.
    validateData: (value) =>
      decodeMixedMainTabMetadata(value).status !== "invalid",
  });
  let closed = false;
  let queued = 0;
  let tail: Promise<unknown> = Promise.resolve();
  function enqueue<T>(
    operation: () => Promise<T>,
    reject: (reason: ReadFailure) => T,
    writing = false
  ): Promise<T> {
    if (closed || queued >= 64)
      return Promise.resolve(reject(closed ? "closed" : "queue-full"));
    // Even a pending writer retires older reads. Ownership, however, only
    // changes on publication or when the original bytes no longer match.
    if (writing) observation.readEpoch = {};
    queued++;
    const next = observation.tail.then(operation).catch(() => reject("io"));
    observation.tail = next;
    tail = next.finally(() => {
      queued--;
    });
    return next;
  }
  async function read(
    observe?: (bytes: string) => void
  ): Promise<MixedMainTabMetadataRead> {
    const persisted = await store.observePersisted((value, bytes) => {
      noteBytes(value.status === "valid" ? bytes : undefined);
      if (typeof bytes === "string") observe?.(bytes);
      if (owner && (owner.token !== observation.token || owner.bytes !== bytes))
        owner = undefined;
      return value;
    });
    if (persisted.status !== "valid") return persisted;
    if (persisted.format !== "version1") return { status: "legacy" };
    const decoded = decodeMixedMainTabMetadata(persisted.data);
    return decoded.status === "valid"
      ? decoded
      : { status: decoded.status === "future" ? "future" : "corrupt" };
  }
  return {
    hasOwnership() {
      return !closed && !!owner && owner.token === observation.token;
    },
    read() {
      return enqueue(
        () => read(),
        (status) => ({ status })
      );
    },
    readObserved() {
      const epoch = observation.readEpoch;
      // Do not acquire ownership by reading. A later publication in this
      // process retires the observation even if the bytes subsequently recur.
      return enqueue(
        async () => {
          let original: string | undefined;
          const result = await read((bytes) => {
            original = bytes;
          });
          if (result.status !== "valid") return result;
          if (original === undefined) return { status: "io" as const };
          const token = observation.token;
          const current = () =>
            !closed &&
            epoch === observation.readEpoch &&
            token === observation.token;
          const exactCurrent = checkpointPublicationGuard(
            original,
            path,
            current,
            () => {
              if (token === observation.token) noteBytes(undefined);
            }
          );
          const receipt = { ...result, current, exactCurrent };
          witnesses.set(receipt, {
            path,
            bytes: original,
            token,
            exactCurrent,
          });
          return receipt;
        },
        (status) => ({ status })
      );
    },
    claimRecovered(
      receipt: object,
      expected: MixedMainTabMetadata,
      current: () => boolean
    ) {
      const witness = witnesses.get(receipt);
      if (witness?.path !== path) return Promise.resolve(false);
      const captured = copyMixedMainTabMetadata(expected);
      if (!captured?.tabs.length) return Promise.resolve(false);
      return enqueue(
        () => {
          const saved = decodeMixedMainTabMetadata(
            (JSON.parse(witness.bytes) as { data: unknown }).data
          );
          if (
            saved.status !== "valid" ||
            saved.data.activeIndex !== captured.activeIndex ||
            saved.data.tabs.length !== captured.tabs.length ||
            saved.data.tabs.some((row, i) => {
              const source = { ...row };
              delete source.position;
              return (
                JSON.stringify(source) !== JSON.stringify(captured.tabs[i])
              );
            })
          )
            return Promise.resolve(false);
          if (
            closed ||
            !current() ||
            closed ||
            witness.token !== observation.token ||
            !witness.exactCurrent()
          )
            return Promise.resolve(false);
          // Transfer ownership once, even if two windows read the same bytes.
          observation.token = {};
          owner = { bytes: witness.bytes, token: observation.token };
          return Promise.resolve(true);
        },
        () => false
      );
    },
    write(
      value: unknown,
      current: () => boolean,
      merge?: (
        previous: MixedMainTabMetadata | undefined,
        owned: boolean
      ) => MixedMainTabMetadata | undefined,
      initial?: object
    ): Promise<MainTabMetadataWrite> {
      let live = true;
      const admitted = () => {
        try {
          live = live && current() === true;
        } catch {
          live = false;
        }
        return live;
      };
      if (!admitted())
        return Promise.resolve({ status: "rejected", reason: "stale" });
      let captured: MixedMainTabMetadata | undefined;
      try {
        captured = copyMixedMainTabMetadata(value);
      } catch {
        /* Inputs may include throwing getters. */
      }
      if (!captured)
        return Promise.resolve({ status: "rejected", reason: "invalid" });
      const candidate = captured;
      if (
        Buffer.byteLength(
          `${JSON.stringify({ version: 1, data: candidate }, null, 2)}\n`
        ) > MAIN_TAB_METADATA_MAX_BYTES
      )
        return Promise.resolve({ status: "rejected", reason: "capacity" });
      let encoded = JSON.stringify(candidate);
      const prior = initial && witnesses.get(initial);
      if (
        initial &&
        (prior?.path !== path || prior.token !== observation.token)
      )
        return Promise.resolve({ status: "rejected", reason: "stale" });
      return enqueue<MainTabMetadataWrite>(
        async () => {
          if (!admitted()) return { status: "rejected", reason: "stale" };
          let protectedFormat: "legacy" | "future" | undefined;
          let mergeFailure: "invalid" | "capacity" | "not-owned" | undefined;
          let publishedBytes: string | undefined;
          let publicationCurrent: (() => boolean) | undefined;
          const result = await store.updateObserved(
            (previous, format, original) => {
              noteBytes(original);
              if (
                prior &&
                (prior.token !== observation.token || prior.bytes !== original)
              ) {
                mergeFailure = "not-owned";
                throw Error("Initial mixed checkpoint changed");
              }
              publicationCurrent = checkpointPublicationGuard(
                original,
                path,
                admitted,
                () => {
                  owner = undefined;
                  observation.token = {};
                }
              );
              const owned =
                !!owner &&
                owner.token === observation.token &&
                owner.bytes === original;
              if (!owned) owner = undefined;
              if (format === "legacy") protectedFormat = "legacy";
              else if (
                format === "version1" &&
                decodeMixedMainTabMetadata(previous).status === "future"
              )
                protectedFormat = "future";
              if (protectedFormat)
                throw Error("Protected mixed session format");
              const decoded =
                format === "missing"
                  ? undefined
                  : decodeMixedMainTabMetadata(previous);
              const proposed = merge
                ? merge(
                    decoded?.status === "valid" ? decoded.data : undefined,
                    owned
                  )
                : candidate;
              if (proposed === undefined) {
                mergeFailure = "not-owned";
                throw Error("Checkpoint is not owned");
              }
              const merged = copyMixedMainTabMetadata(proposed);
              if (!merged) {
                mergeFailure = "invalid";
                throw Error("Invalid merged checkpoint");
              }
              const bytes = `${JSON.stringify({ version: 1, data: merged }, null, 2)}\n`;
              if (Buffer.byteLength(bytes) > MAIN_TAB_METADATA_MAX_BYTES) {
                mergeFailure = "capacity";
                throw Error("Merged checkpoint capacity");
              }
              encoded = JSON.stringify(merged);
              if (bytes !== original) {
                publishedBytes = bytes;
              }
              return merged;
            },
            () => publicationCurrent?.() === true
          );
          if ("stale" in result && result.stale)
            return { status: "rejected", reason: "stale" };
          if (result.attempted) {
            if (publishedBytes !== undefined) {
              observation.token = {};
              observation.bytes = publishedBytes;
            }
            const persisted = result.persisted;
            if (
              persisted.status === "valid" &&
              persisted.format === "version1" &&
              JSON.stringify(persisted.data) === encoded
            ) {
              if (result.confirmed && publishedBytes !== undefined && !closed)
                owner = { bytes: publishedBytes, token: observation.token };
              else if (!result.confirmed) owner = undefined;
              return { status: "committed" };
            }
            owner = undefined;
            return { status: "unknown", reason: "io" };
          }
          if (mergeFailure) return { status: "rejected", reason: mergeFailure };
          if (protectedFormat)
            return { status: "rejected", reason: protectedFormat };
          const observed = await read();
          return observed.status === "valid" || observed.status === "missing"
            ? { status: "unknown", reason: "io" }
            : { status: "rejected", reason: observed.status };
        },
        (reason) => ({ status: "rejected", reason }),
        true
      );
    },
    async close() {
      if (closed) {
        await tail;
        return;
      }
      closed = true;
      owner = undefined;
      await tail;
      owner = undefined;
      if (--observation.stores === 0) slotObservations.delete(path);
    },
  };
}
