import { localImageReference } from "../shared/local-images";

import {
  createEditingImagePool,
  type EditingImageLease,
} from "./editing-image-pool";
import type { ImageTransport } from "./local-images";

// Only the pool sees the synthetic key. The service always gets the real handle
// and original spelling. A new scope represents a fresh document/asset epoch.
export function createSharedEditingImageBudget(
  scheduleRetry?: Parameters<typeof createEditingImagePool>[2]
) {
  const routes = new Map<
    string,
    { handle: string; reference: string; read: ImageTransport }
  >();
  const pool = createEditingImagePool(
    "",
    (request) => {
      const route = routes.get(request.reference);
      if (!route) throw Error("Missing image route");
      const { read, handle, reference } = route;
      return read({ ...request, handle, reference });
    },
    scheduleRetry
  );

  function attach(handle: string, read: ImageTransport) {
    let closed = false,
      invalidating = false;
    let keys = new Map<string, { id: string; uses: number }>();
    const leases = new Set<EditingImageLease>();
    function invalidate() {
      if (invalidating) return;
      invalidating = true;
      // Releasing one lease can pump another. Revoke all routes first.
      for (const key of keys.values()) routes.delete(key.id);
      keys = new Map();
      const errors: unknown[] = [];
      for (const lease of leases) {
        try {
          lease.release();
        } catch (error) {
          errors.push(error);
        }
      }
      invalidating = false;
      if (errors.length) throw new AggregateError(errors);
    }
    return {
      acquire(reference: string, notify: () => void) {
        if (closed || invalidating) return null;
        const generation = keys;
        const path = localImageReference(reference);
        if (path === null) return null;
        let key = keys.get(path);
        if (!key) {
          key = { id: crypto.randomUUID(), uses: 0 };
          keys.set(path, key);
          routes.set(key.id, { handle, reference, read });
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
              generation.delete(path);
            }
            inner.release();
          },
        };
        leases.add(lease);
        if (closed || generation !== keys) {
          lease.release();
          return null;
        }
        delivered = true;
        return lease;
      },
      invalidate,
      dispose() {
        if (closed) return;
        closed = true;
        invalidate();
      },
    };
  }
  return {
    attach,
    diagnostics: () => ({ ...pool.diagnostics(), routes: routes.size }),
  };
}
