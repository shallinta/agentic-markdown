import type { SessionAuthorizationHint } from "../../shared/root-roster";
import type { RootRosterState } from "../workspace/root-roster";

import { createMixedMainTabCheckpointMetadataStore } from "./main-tab-mixed-metadata-store";

/** A roster match describes selection progress only. It cannot authorize a read. */
export async function readSessionAuthorizationHint(
  settingsDir: string,
  state: RootRosterState,
  current: () => boolean
): Promise<SessionAuthorizationHint | undefined> {
  if (state.failure || state.readOnly || !current()) return;
  const store = createMixedMainTabCheckpointMetadataStore(settingsDir);
  try {
    const record = await store.readObserved();
    if (record.status !== "valid" || !current()) return;
    let standaloneCount = 0;
    const roots = new Set<string>();
    const fingerprints = new Set<string>();
    for (const row of record.data.tabs) {
      if (fingerprints.has(row.fingerprint)) return;
      fingerprints.add(row.fingerprint);
      if (row.kind === "standalone") standaloneCount++;
      else roots.add(row.rootId);
    }
    if (!standaloneCount) return;
    const pendingRootIds = state.pending
      .filter((row) => roots.has(row.id))
      .map((row) => row.id);
    const liveCount = state.live.filter((row) => roots.has(row.id)).length;
    if (
      liveCount + pendingRootIds.length !== roots.size ||
      !record.exactCurrent()
    )
      return;
    return { rootCount: roots.size, standaloneCount, pendingRootIds };
  } finally {
    await store.close();
  }
}
