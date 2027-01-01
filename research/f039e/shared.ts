import {
  createEditingImagePool,
  type EditingImageLease,
} from "../../apps/desktop/src/client/editing-image-pool";
import type { ImageTransport } from "../../apps/desktop/src/client/local-images";
import { localImageReference } from "../../apps/desktop/src/shared/local-images";

// Only the pool sees the synthetic key. The service always gets the real handle
// and original spelling. A new scope represents a fresh document/asset epoch.
export function sharedImages(
  read: ImageTransport,
  scheduleRetry?: Parameters<typeof createEditingImagePool>[2]
) {
  const routes = new Map<string, { handle: string; reference: string }>();
  const pool = createEditingImagePool(
    "",
    (request) => {
      const route = routes.get(request.reference);
      if (!route) throw Error("Missing image route");
      return read({ ...request, ...route });
    },
    scheduleRetry
  );

  function attach(handle: string) {
    let closed = false;
    const keys = new Map<string, { id: string; uses: number }>();
    const leases = new Set<EditingImageLease>();
    return {
      acquire(reference: string, notify: () => void) {
        if (closed) return null;
        const path = localImageReference(reference);
        if (path === null) return null;
        let key = keys.get(path);
        if (!key) {
          key = { id: crypto.randomUUID(), uses: 0 };
          keys.set(path, key);
          routes.set(key.id, { handle, reference });
        }
        key.uses++;
        // The transport may synchronously close the scope before acquire returns.
        // A lease never handed to the caller must not notify that caller.
        let delivered = false;
        const inner = pool.acquire(key.id, () => {
          if (delivered) notify();
        });
        if (!inner) throw Error("Unexpected pool rejection");
        const lease = {
          getSnapshot: inner.getSnapshot,
          release() {
            if (!leases.delete(lease)) return;
            if (--key.uses === 0) {
              routes.delete(key.id);
              keys.delete(path);
            }
            inner.release();
          },
        };
        leases.add(lease);
        if (closed) {
          lease.release();
          return null;
        }
        delivered = true;
        return lease;
      },
      close() {
        if (closed) return;
        closed = true;
        const errors: unknown[] = [];
        for (const lease of leases) {
          try {
            lease.release();
          } catch (error) {
            errors.push(error);
          }
        }
        if (errors.length) throw new AggregateError(errors);
      },
    };
  }
  return {
    attach,
    diagnostics: () => ({ ...pool.diagnostics(), routes: routes.size }),
  };
}
