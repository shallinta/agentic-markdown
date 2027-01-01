import type { DocumentSnapshot } from "../../shared/documents";
import {
  type MainTabCheckpointViewport,
  validMainTabCheckpointViewport,
} from "../../shared/main-tab-checkpoint";

import { resolveMainTabBlockAnchor } from "./main-tab-anchor-worker-client";
import type { StoredMainTabPosition } from "./main-tab-position-codec";

/** Resolve only changed bodies. A parser timeout keeps source coordinates,
 * whereas caller cancellation invalidates the whole recovery via check(). */
export async function resolveGroupViewports(
  snapshots: readonly DocumentSnapshot[],
  positions: readonly (StoredMainTabPosition | undefined)[],
  activeIndex: number,
  check: () => void,
  signal?: AbortSignal,
  resolveViewport = resolveMainTabBlockAnchor
) {
  const viewports = positions.map(
    (position): MainTabCheckpointViewport | undefined =>
      position && {
        from: position.from,
        offset: position.offset,
        ratio: position.ratio,
      }
  );
  const ordered = [
    activeIndex,
    ...positions.map((_, index) => index).filter((i) => i !== activeIndex),
  ];
  const candidates = ordered.filter((index) => {
    const block = positions[index]?.block;
    return block && block.contentHash !== snapshots[index].hash;
  });
  let attemptedResolution = false;
  if (!candidates.length) return { viewports, attemptedResolution };
  const resolution = new AbortController();
  const abort = () => resolution.abort();
  signal?.addEventListener("abort", abort, { once: true });
  if (signal?.aborted) abort();
  const deadline = performance.now() + 5000;
  const timer = setTimeout(abort, 5000);
  try {
    for (const index of candidates) {
      check();
      if (resolution.signal.aborted || performance.now() >= deadline) break;
      attemptedResolution = true;
      try {
        const result = await resolveViewport(
          snapshots[index].text,
          positions[index]!,
          resolution.signal
        );
        // Snapshot once before validating. Never retain parser-owned fields.
        const viewport = result && { ...result };
        if (
          !resolution.signal.aborted &&
          performance.now() < deadline &&
          validMainTabCheckpointViewport(viewport)
        ) {
          const { from, offset, ratio } = viewport;
          viewports[index] = { from, offset, ratio };
        }
      } catch {
        // An optional parser failure leaves the saved source/ratio fallback.
      }
      check();
    }
    return { viewports, attemptedResolution };
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", abort);
  }
}
