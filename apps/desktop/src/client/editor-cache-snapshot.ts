import type { EditingImagePool } from "./editing-image-pool";
import type { measureMarkdownTrees } from "./markdown-tree-inventory";

type ImageCosts = Pick<
  ReturnType<EditingImagePool["diagnostics"]>,
  "retained" | "presentation" | "inflight"
>;

// One main view at a time. Never fall back to an earlier view after unmount.
export function createMainImageSample() {
  let current: { read(): ImageCosts | undefined } | undefined;
  return {
    mount(read: () => ImageCosts | undefined) {
      const owner = { read };
      current = owner;
      return () => {
        if (current === owner) current = undefined;
      };
    },
    diagnostics: () => current?.read(),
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
