import { localImageReference } from "../shared/local-images";

import {
  createEditingImagePool,
  type EditingImageLease,
} from "./editing-image-pool";
import type { ImageTransport } from "./local-images";

// Only the pool sees the synthetic key. The service always gets the real handle
// and original spelling. A new scope represents a fresh document/asset epoch.
export function createSharedEditingImageBudget(
  scheduleRetry?: Parameters<typeof createEditingImagePool>[2],
  scheduleExpiry = (expire: () => void) => {
    const timer = setTimeout(expire, 1000);
    return () => clearTimeout(timer);
  }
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

  function attach(
    handle: string,
    read: ImageTransport,
    visibleDuringTyping?: () => ReadonlySet<string> | undefined
  ) {
    let closed = false,
      invalidating = false;
    let keys = new Map<string, { id: string; uses: number }>();
    const leases = new Set<EditingImageLease>();
    const releasing = new Set<string>();
    let editing = false;
    const held = new Map<string, string>();
    let expiry: { cancel: () => void; edited: boolean } | undefined;
    function stopExpiry() {
      expiry?.cancel();
      expiry = undefined;
    }
    function expire() {
      stopExpiry();
      for (const id of held.values()) pool.cancelReservation(id);
      held.clear();
    }
    function armExpiry() {
      if (expiry) return;
      const ticket = {
        edited: false,
        cancel: scheduleExpiry(() => {
          if (expiry !== ticket) return;
          expiry = undefined;
          // Check once per interval, never parse or reschedule per keystroke.
          // A revision that stops changing cannot keep an unused reservation.
          let visible: ReadonlySet<string> | undefined;
          try {
            if (ticket.edited) visible = visibleDuringTyping?.();
          } finally {
            for (const [path, id] of held) {
              if (visible?.has(path)) continue;
              pool.cancelReservation(id);
              held.delete(path);
            }
            if (held.size) armExpiry();
          }
        }),
      };
      expiry = ticket;
    }
    function invalidate() {
      if (invalidating) return;
      invalidating = true;
      editing = false;
      expire();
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
      beginEdit() {
        if (closed || invalidating) return;
        if (expiry) expiry.edited = true;
        if (editing || !leases.size) return;
        // CodeMirror removes the old widgets synchronously after plugin update.
        // Selection changes, scroll and other later releases are not edits.
        editing = true;
        queueMicrotask(() => {
          editing = false;
        });
      },
      expire,
      acquire(this: void, reference: string, notify: () => void) {
        if (closed || invalidating) return null;
        const generation = keys;
        const path = localImageReference(reference);
        if (path === null || releasing.has(path)) return null;
        let key = keys.get(path);
        if (!key) {
          key = { id: held.get(path) ?? crypto.randomUUID(), uses: 0 };
          keys.set(path, key);
          routes.set(key.id, { handle, reference, read });
        }
        key.uses++;
        // The transport may synchronously close the scope before acquire returns.
        // A lease never handed to the caller must not notify that caller.
        let delivered = false;
        const inner = pool.acquire(key.id, () => {
          if (held.get(path) === key.id && !pool.hasReservation(key.id)) {
            held.delete(path);
            if (!held.size) stopExpiry();
          }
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
              if (!editing) pool.cancelReservation(key.id);
            }
            // A synchronous release notification must not reopen the old
            // entry before the pool has discarded its pixels and charged it.
            const outermost = !releasing.has(path);
            releasing.add(path);
            try {
              inner.release(() => {
                if (!editing || generation !== keys) return false;
                held.set(path, key.id);
                armExpiry();
                return true;
              });
            } finally {
              if (outermost) releasing.delete(path);
            }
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
      dispose(this: void) {
        if (closed) return;
        closed = true;
        invalidate();
      },
    };
  }
  return {
    attach,
    // A tab leaving the only visible editor never needs a typing reservation.
    // Keep the transport slot in the workspace, but drop all per-view demand.
    attachMain(handle: string, read: ImageTransport) {
      const { acquire, invalidate, dispose } = attach(handle, read);
      return { acquire, invalidate, dispose, diagnostics: pool.diagnostics };
    },
    remainingLiveBytes: pool.remainingLiveBytes,
    onGrowth: pool.onGrowth,
    reservedBytes: pool.reservedBytes,
    diagnostics: () => ({ ...pool.diagnostics(), routes: routes.size }),
  };
}
