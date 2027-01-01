import type { FenceWorkerLoader } from "./fence-batches";
import { loadFenceWorker } from "./fence-language";
import { createEditingFenceHighlighting } from "./fence-language-lab";
import type { FenceWorker } from "./fence-worker-client";

function counters() {
  return { created: 0, terminated: 0, sent: 0 };
}

// One sample per region lab window. Never retain workers or message bodies
// in the sample. The client still owns its listeners and termination.
export function createRegionFenceSample(
  load: FenceWorkerLoader = loadFenceWorker,
  defer?: Parameters<typeof createEditingFenceHighlighting>[1]
) {
  const totals = { javascript: counters(), json: counters() };
  const observe: FenceWorkerLoader = async (id) => {
    const factory = await load(id);
    const counts = totals[id];
    return (): FenceWorker => {
      const worker = factory();
      counts.created++;
      return {
        get onmessage() {
          return worker.onmessage;
        },
        set onmessage(value) {
          worker.onmessage = value;
        },
        get onmessageerror() {
          return worker.onmessageerror;
        },
        set onmessageerror(value) {
          worker.onmessageerror = value;
        },
        get onerror() {
          return worker.onerror;
        },
        set onerror(value) {
          worker.onerror = value;
        },
        postMessage(request) {
          worker.postMessage(request);
          counts.sent++;
        },
        terminate() {
          worker.terminate();
          counts.terminated++;
        },
      };
    };
  };
  return {
    extension: createEditingFenceHighlighting(observe, defer, {
      waitingPerModule: 1,
    }),
    read: () => ({
      javascript: { ...totals.javascript },
      json: { ...totals.json },
    }),
  };
}

export type RegionFenceSample = ReturnType<typeof createRegionFenceSample>;
