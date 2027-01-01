import type { measureMarkdownTrees } from "./markdown-tree-inventory";
import type { createSharedEditingImageBudget } from "./shared-editing-image-budget";

/** One explicit sample of the controller and the single pool shared by its views. */
export function sampleEditorCaches(
  controller: {
    measureMarkdownTrees(): ReturnType<typeof measureMarkdownTrees>;
  },
  images: Pick<
    ReturnType<typeof createSharedEditingImageBudget>,
    "diagnostics" | "reservedBytes"
  >
) {
  const trees = controller.measureMarkdownTrees();
  const { retained, presentation, inflight } = images.diagnostics();
  const reserved = images.reservedBytes();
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
