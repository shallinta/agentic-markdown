import { randomUUID } from "node:crypto";

import type { DocumentSnapshot } from "../../shared/documents";
import type { MainTabCheckpointViewport } from "../../shared/main-tab-checkpoint";
import { validRootRosterId } from "../../shared/root-roster";
import { WORKSPACE_MAX_ROOTS } from "../../shared/workspace";
import type { TrustedDocumentService } from "../documents";

import type {
  MainTabGroupRecoveryDependencies,
  MainTabMultiRootRecoveryInput,
} from "./main-tab-group-recovery";
import { resolveGroupViewports } from "./main-tab-group-viewports";
import { createMainTabMixedMetadataBinder } from "./main-tab-mixed-binder";
import { resolveMixedMainTabCandidates } from "./main-tab-mixed-candidates";
import type { MixedMainTabRow } from "./main-tab-mixed-metadata";
import type { createMixedMainTabCheckpointMetadataStore } from "./main-tab-mixed-metadata-store";
import { selectStandaloneForRecovery } from "./main-tab-standalone-recovery";

type Dependencies = Pick<
  MainTabGroupRecoveryDependencies,
  "roster" | "workspace" | "resolveViewport"
> & {
  documents: Pick<
    TrustedDocumentService,
    | "captureContentSearchBindings"
    | "selectForRecovery"
    | "release"
    | "ownsRecoverySnapshot"
    | "verifyRecoverySnapshots"
    | "currentRecoverySnapshot"
  >;
  store: Pick<
    ReturnType<typeof createMixedMainTabCheckpointMetadataStore>,
    "readObserved"
  >;
};
type Roots = MainTabMultiRootRecoveryInput["roots"];
type Release = "released" | "unknown";
type Tab = Pick<MixedMainTabRow, "mode" | "pinned"> & {
  snapshot: DocumentSnapshot;
  viewport?: MainTabCheckpointViewport;
};
type Failure = "unavailable" | "cancelled" | "stale" | "unknown" | "busy";
type Result =
  | { status: Failure }
  | {
      status: "ready";
      tabs: readonly Tab[];
      activeIndex: number;
      current(): boolean;
      verifyDelivery(): boolean;
      revalidate(): Promise<boolean>;
      release(): Promise<Release>;
    };

/** One reader per main window. Selection and opening stay in Bun, without
 * claiming the checkpoint or making any partial result visible. */
export function createMixedMainTabGroupReader(deps: Dependencies) {
  const { store, workspace, documents, roster } = deps;
  let busy = false;
  return {
    async read(
      input: Roots,
      callerCurrent: () => boolean,
      signal?: AbortSignal
    ): Promise<Result> {
      if (busy) return { status: "busy" };
      busy = true;
      let live = true;
      const proofs: { current(): boolean }[] = [];
      const current = () => {
        try {
          live =
            live &&
            !signal?.aborted &&
            callerCurrent() === true &&
            proofs.every((p) => p.current() === true);
        } catch {
          live = false;
        }
        return live;
      };
      const check = () => {
        if (!current()) throw Error("STALE_MIXED_SESSION");
      };
      const owned = new Map<
        string,
        {
          snapshot: DocumentSnapshot;
          requestId: string;
          release(): Promise<Release>;
        }
      >();
      let releasing: Promise<Release> | undefined;
      const release = () => {
        live = false;
        releasing ??= Promise.resolve().then(async (): Promise<Release> => {
          let outcome: Release = "released";
          for (const grant of owned.values()) {
            try {
              if ((await grant.release()) !== "released") outcome = "unknown";
            } catch {
              outcome = "unknown";
            }
          }
          return outcome;
        });
        return releasing;
      };
      const fail = async (status: Failure): Promise<Result> => ({
        status: (await release()) === "released" ? status : "unknown",
      });
      let opening = false;
      try {
        if (!current()) return { status: "stale" };
        if (!Array.isArray(input) || input.length > WORKSPACE_MAX_ROOTS)
          return { status: "unavailable" };
        const roots: Roots = Array.from(
          input as Roots,
          ({ root, generation, expectedRootId }) => ({
            root,
            generation,
            expectedRootId,
          })
        );
        const scopes = new Map<string, string>();
        for (const { root, generation, expectedRootId } of roots) {
          if (
            !validRootRosterId(root) ||
            !validRootRosterId(expectedRootId) ||
            !Number.isSafeInteger(generation) ||
            generation < 1 ||
            scopes.has(expectedRootId)
          )
            return { status: "unavailable" };
          const scope = workspace.captureMainTabCandidates(root, generation);
          if (!scope) return { status: "unavailable" };
          proofs.push(scope);
          scopes.set(expectedRootId, scope.path);
        }
        const record = await store.readObserved();
        check();
        if (record.status !== "valid" || record.data.activeIndex === null)
          return { status: "unavailable" };
        proofs.push(record);
        const { tabs: saved, activeIndex } = record.data;
        const rootIds = new Set(
          saved.flatMap((t) => (t.kind === "root" ? [t.rootId] : []))
        );
        if (
          rootIds.size !== roots.length ||
          new Set(saved.map((t) => t.fingerprint)).size !== saved.length
        )
          return { status: "unavailable" };
        for (const id of rootIds) {
          const path = scopes.get(id);
          if (!path) return { status: "unavailable" };
          const proof = await roster.confirmExpansionIdentity(path);
          check();
          if (proof?.id !== id) return { status: "unavailable" };
          proofs.push(proof);
        }
        const standalone: DocumentSnapshot[] = [];
        for (const row of saved) {
          if (row.kind !== "standalone") continue;
          check();
          if (!record.exactCurrent()) return await fail("stale");
          const picked = await selectStandaloneForRecovery(
            documents,
            { path: row.path, fingerprint: row.fingerprint },
            current
          );
          if (picked.status !== "ready") return await fail(picked.status);
          owned.set(picked.snapshot.handle, picked);
          standalone.push(picked.snapshot);
          check();
        }
        // Use one observation throughout. Opening another document invalidates
        // the candidate resolver's grant-count proof, so rebind the final set below.
        const plan = await resolveMixedMainTabCandidates(
          { ...deps, store: { readObserved: () => Promise.resolve(record) } },
          { roots, standalone },
          signal
        );
        check();
        if (plan.status !== "ready" || !plan.current())
          return await fail("unavailable");
        const snapshots: DocumentSnapshot[] = [];
        for (const row of plan.tabs) {
          check();
          if (row.kind === "standalone") {
            const picked = owned.get(row.identity.handle);
            if (!picked) return await fail("unknown");
            snapshots.push(picked.snapshot);
            continue;
          }
          const requestId = randomUUID();
          const { root, generation, entry, fingerprint } = row;
          opening = true;
          const response = await workspace.openMainTabCandidate(
            { root, generation, entry, fingerprint, requestId },
            {
              retainRecoveryStamp: true,
              mixedRecovery: true,
              check,
              verify(verifyOpen) {
                verifyOpen();
                return Promise.resolve();
              },
            }
          );
          opening = false;
          const matches =
            response.protocolVersion === 1 && response.requestId === requestId;
          if (!response.ok)
            return await fail(
              !matches ? "unknown" : current() ? "unavailable" : "stale"
            );
          const snapshot = response.snapshot;
          if (
            !snapshot ||
            !documents.ownsRecoverySnapshot(snapshot, requestId) ||
            owned.has(snapshot.handle)
          )
            return await fail("unknown");
          const handle = snapshot.handle;
          owned.set(handle, {
            snapshot,
            requestId,
            async release() {
              if (!documents.ownsRecoverySnapshot(snapshot, requestId))
                return "unknown";
              const id = randomUUID();
              const reply = await documents.release({
                protocolVersion: 1,
                requestId: id,
                handle,
              });
              return reply.protocolVersion === 1 &&
                reply.requestId === id &&
                reply.ok &&
                reply.snapshot === null
                ? "released"
                : "unknown";
            },
          });
          // Even with a damaged envelope the service may have committed this
          // exact request. Clean up only after proving ownership above.
          if (!matches) return await fail("unknown");
          check();
          if (snapshot.explicitStandalone !== false)
            return await fail("unavailable");
          snapshots.push(snapshot);
        }
        const sources = snapshots.map(
          ({ handle, documentId, revision, hash }, i) => ({
            handle,
            documentId,
            revision,
            hash,
            mode: saved[i].mode,
            pinned: saved[i].pinned,
          })
        );
        const bound = await createMainTabMixedMetadataBinder(deps).bind(
          { tabs: sources, activeIndex },
          signal
        );
        check();
        if (
          bound.status !== "ready" ||
          bound.data.tabs.length !== saved.length ||
          bound.data.tabs.some((row, i) => {
            const previous = saved[i];
            if (row.fingerprint !== previous.fingerprint) return true;
            return row.kind === "root"
              ? previous.kind !== "root" ||
                  row.rootId !== previous.rootId ||
                  row.relativePath !== previous.relativePath
              : previous.kind !== "standalone" || row.path !== previous.path;
          })
        )
          return await fail("unavailable");
        proofs.push(bound);
        const { viewports } = await resolveGroupViewports(
          snapshots,
          saved.map((tab) => tab.position),
          activeIndex,
          check,
          signal,
          deps.resolveViewport
        );
        check();
        const verifyDelivery = () => {
          try {
            live =
              current() &&
              record.exactCurrent() &&
              Array.from(owned.values()).every(({ snapshot, requestId }) =>
                documents.currentRecoverySnapshot(snapshot, requestId)
              );
          } catch {
            live = false;
          }
          return live;
        };
        const revalidate = async () => {
          try {
            check();
            if (!(await documents.verifyRecoverySnapshots(snapshots, check)))
              live = false;
            return verifyDelivery();
          } catch {
            live = false;
            return false;
          }
        };
        if (!(await revalidate()) || !verifyDelivery())
          return await fail("stale");
        return {
          status: "ready",
          tabs: snapshots.map((snapshot, i) => {
            const { mode, pinned } = saved[i];
            return {
              snapshot,
              mode,
              pinned,
              ...(viewports[i] ? { viewport: viewports[i] } : {}),
            };
          }),
          activeIndex,
          current,
          verifyDelivery,
          revalidate,
          release,
        };
      } catch {
        return await fail(
          opening ? "unknown" : current() ? "unavailable" : "stale"
        );
      } finally {
        busy = false;
      }
    },
  };
}
