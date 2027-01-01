import { EditorView } from "@codemirror/view";

import type { FenceWorkerLoader } from "./fence-batches";
import { loadFenceWorker } from "./fence-language";
import { createEditingFenceHighlighting } from "./fence-language-lab";
import type { FenceModule } from "./fence-protocol";
import type { FenceWorker } from "./fence-worker-client";

export const fenceModuleLabels = {
  javascript: "脚本",
  json: "JSON",
  python: "Python",
  css: "CSS",
  html: "HTML",
  xml: "XML",
  yaml: "YAML",
  shell: "Shell",
  go: "Go",
  java: "Java",
  rust: "Rust",
  cpp: "C++",
} satisfies Record<FenceModule, string>;

export const fenceModules = Object.keys(fenceModuleLabels) as FenceModule[];

function perModule<T>(read: (id: FenceModule) => T) {
  return Object.fromEntries(fenceModules.map((id) => [id, read(id)])) as Record<
    FenceModule,
    T
  >;
}

function counters() {
  return { created: 0, terminated: 0, sent: 0 };
}

interface PaintProbe {
  ready(): boolean;
  repaint(): (() => boolean) | undefined;
  deferred(): boolean;
  marks(): number;
}

// DOM order is main, upper side, lower side. Never keep a reference to
// an editor between button events or attribute a later sample to an old view.
export function repaintThree(probes: PaintProbe[], sent: () => number) {
  if (
    probes.length !== 3 ||
    new Set(probes).size !== 3 ||
    !probes.every((probe) => probe.ready())
  )
    return;
  const before = sent();
  const checks: (() => boolean)[] = [];
  for (const probe of probes) {
    const current = probe.repaint();
    if (!current?.()) return;
    checks.push(current);
  }
  if (!checks.every((current) => current())) return;
  return {
    sent: sent() - before,
    deferred: probes.flatMap((probe, i) => (probe.deferred() ? [i + 1] : [])),
    marks: probes.map((probe) => probe.marks()),
  };
}

// One sample per region lab window. Never retain workers or message bodies
// in the sample. The client still owns its listeners and termination.
export function createRegionFenceSample(
  load: FenceWorkerLoader = loadFenceWorker,
  defer?: Parameters<typeof createEditingFenceHighlighting>[1]
) {
  const totals = perModule(counters);
  let sentUnits = 0;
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
          for (const text of request.texts) sentUnits += text.length;
        },
        terminate() {
          worker.terminate();
          counts.terminated++;
        },
      };
    };
  };
  const extension = createEditingFenceHighlighting(observe, defer, {
    waitingPerModule: 1,
    shareWindowBudget: true,
  });
  function visible(root: HTMLElement) {
    const probes: PaintProbe[] = [];
    for (const element of root.querySelectorAll<HTMLElement>(".cm-editor")) {
      const probe = EditorView.findFromDOM(element)?.plugin(
        extension[0]
      )?.probe;
      if (probe) probes.push(probe);
    }
    return probes;
  }
  return {
    extension,
    repaint(root: HTMLElement) {
      const probes = visible(root);
      const before = sentUnits;
      const sent = perModule((id) => totals[id].sent);
      const result = repaintThree(probes, () =>
        Object.values(totals).reduce((sum, counts) => sum + counts.sent, 0)
      );
      if (!result) return;
      return {
        ...result,
        counts: perModule((id) => totals[id].sent - sent[id]),
        units: sentUnits - before,
      };
    },
    marks(root: HTMLElement) {
      return visible(root).map((probe) => probe.marks());
    },
    read: () => perModule((id) => ({ ...totals[id] })),
  };
}

export type RegionFenceSample = ReturnType<typeof createRegionFenceSample>;
