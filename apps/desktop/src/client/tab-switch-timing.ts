import type { EditorState } from "@codemirror/state";

import { editorFaultSession, type EditorFaultSession } from "./editor-fault";

interface Tabs {
  getSnapshot(): { snapshot?: { documentId: string } | null };
  getEditor(id: string): { state: EditorState } | undefined;
  activateTab(id: string): void;
}

const clock = {
  now: () => performance.now(),
  frame: (run: () => void) => requestAnimationFrame(run),
  cancel: (id: number) => cancelAnimationFrame(id),
  visible: () => !document.hidden,
  watchVisibility(stop: () => void) {
    document.addEventListener("visibilitychange", stop);
    return () => document.removeEventListener("visibilitychange", stop);
  },
};

// All times share the start of activateTab. A synchronous React commit may
// finish before activateTab returns. Frame callbacks are not paint timestamps.
export function createTabSwitchTiming(timer = clock) {
  const recent: number[][] = [];
  let completed = 0;
  let interrupted = 0;
  let pending:
    | {
        target: EditorFaultSession;
        start: number;
        mount?: number;
        stop: () => void;
      }
    | undefined;

  return {
    read: () => ({
      completed,
      interrupted,
      recent: recent.map((row) => [...row]),
    }),
    mounted(session: EditorFaultSession) {
      if (pending?.target !== session) return;
      pending.mount = timer.now() - pending.start;
      return pending.stop;
    },
    activate(tabs: Tabs, id: string) {
      const active = () => tabs.getSnapshot().snapshot?.documentId === id;
      if (active()) return tabs.activateTab(id);
      pending?.stop();
      const session = () => tabs.getEditor(id)?.state.field(editorFaultSession);
      const target = session();
      if (!target || target.fault || !timer.visible())
        return tabs.activateTab(id);

      let frame: number | undefined;
      const unwatch = timer.watchVisibility(stop);
      function finish() {
        pending = undefined;
        unwatch();
        if (frame !== undefined) timer.cancel(frame);
      }
      function stop() {
        if (pending !== request) return;
        interrupted++;
        finish();
      }
      const valid = () =>
        pending === request &&
        timer.visible() &&
        active() &&
        session() === target &&
        !target.fault;
      const request = { target, start: timer.now(), stop };
      pending = request;
      try {
        tabs.activateTab(id);
      } catch (error) {
        stop();
        throw error;
      }
      const elapsed = () => timer.now() - request.start;
      const returned = elapsed();
      if (!valid()) return stop();
      frame = timer.frame(() => {
        const first = elapsed();
        const mount = pending?.mount;
        if (mount === undefined || !valid()) return stop();
        frame = timer.frame(() => {
          const second = elapsed();
          if (!valid()) return stop();
          finish();
          completed++;
          recent.push([returned, mount, first, second]);
          if (recent.length > 12) recent.shift();
        });
      });
    },
  };
}

export type TabSwitchTiming = ReturnType<typeof createTabSwitchTiming>;
