import type { ImageTransport } from "../../apps/desktop/src/client/local-images";
import { createSharedEditingImageBudget } from "../../apps/desktop/src/client/shared-editing-image-budget";

// Preserve the original experiment API while exercising the live adapter.
export function sharedImages(
  read: ImageTransport,
  scheduleRetry?: Parameters<typeof createSharedEditingImageBudget>[0]
) {
  const shared = createSharedEditingImageBudget(scheduleRetry);
  return {
    diagnostics: shared.diagnostics,
    attach(handle: string) {
      const scope = shared.attach(handle, read);
      return {
        acquire: (reference: string, notify: () => void) =>
          scope.acquire(reference, notify),
        close: () => scope.dispose(),
      };
    },
  };
}
