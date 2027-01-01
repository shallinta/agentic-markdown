import { MAX_IMAGE_CACHE_BYTES } from "../shared/local-images";

import type { EditingImagePool } from "./editing-image-pool";
import type { measureMarkdownTrees } from "./markdown-tree-inventory";

type ImageCosts = Pick<
  ReturnType<EditingImagePool["diagnostics"]>,
  "retained" | "presentation" | "inflight"
>;

// One main view at a time. Never fall back to an earlier view after unmount.
export function createMainImageSample(
  trackGrowth = false,
  readInflight?: () => number
) {
  let current: { read(): ImageCosts | undefined } | undefined;
  const listeners = new Set<() => void>();
  return {
    mount(read: () => ImageCosts | undefined) {
      const owner = { read };
      current = owner;
      return {
        // The window pool coalesces growth. Each mount owns its subscription.
        // A delayed notification from a departing view must not end a new hold.
        notifyGrowth: trackGrowth
          ? () => {
              if (current === owner)
                for (const listener of listeners) listener();
            }
          : undefined,
        release() {
          if (current === owner) current = undefined;
        },
      };
    },
    diagnostics(): ImageCosts | undefined {
      const live = current?.read();
      if (live) return live;
      // The workspace slot outlives the image plugin, even on an empty tab strip.
      // Only transport can be charged without a validated editing view.
      const inflight = readInflight?.();
      return inflight ? { retained: 0, presentation: 0, inflight } : undefined;
    },
    remainingLiveBytes() {
      const costs = current?.read();
      return costs
        ? MAX_IMAGE_CACHE_BYTES - costs.retained - costs.presentation
        : MAX_IMAGE_CACHE_BYTES;
    },
    onGrowth: (listener: () => void) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
export type MainImageSample = ReturnType<typeof createMainImageSample>;

export function sampleEditorCaches(
  controller: {
    measureMarkdownTrees(): ReturnType<typeof measureMarkdownTrees>;
  },
  images?: {
    diagnostics(): ImageCosts | undefined;
    reservedBytes?(): number;
  }
) {
  const trees = controller.measureMarkdownTrees();
  const {
    retained = 0,
    presentation = 0,
    inflight = 0,
  } = images?.diagnostics() ?? {};
  const reserved = images?.reservedBytes?.() ?? 0;
  // A live image result and its displays are demand-owned. An editing
  // reservation holds capacity only. In-flight transport has a separate bound.
  const visibleTreeBytes =
    trees.byRole.active.accountedBytes + trees.byRole.visible.accountedBytes;
  const backgroundTreeBytes = trees.byRole.background.accountedBytes;
  const indexes = trees.indexBytesByRole;
  const visibleIndexBytes = indexes.active + indexes.visible;
  const protectedBytes =
    visibleTreeBytes + visibleIndexBytes + retained + presentation;
  const backgroundOnlyBytes = backgroundTreeBytes + indexes.background;
  return {
    visibleTreeBytes,
    backgroundTreeBytes,
    visibleIndexBytes,
    backgroundIndexBytes: indexes.background,
    protectedBytes,
    backgroundOnlyBytes,
    retainedImageBytes: retained,
    presentationBytes: presentation,
    accountedBytes: protectedBytes + backgroundOnlyBytes,
    reservedImageBytes: reserved,
    inflightLimitBytes: inflight,
  };
}
