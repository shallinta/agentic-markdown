import {
  validRootRosterRequest,
  type RootRosterResponse,
} from "../../shared/root-roster";
import { readSessionAuthorizationHint } from "../session/main-tab-authorization-hints";

import { createRootRoster } from "./root-roster";

/** Metadata only: the workspace supplies committed authority; RPC never supplies paths. */
export function createRootRosterService(
  settingsDir: string,
  suspended: () => boolean,
  notify: () => void,
  generation: () => number = () => 0,
  onDurableChange?: () => void,
  sessionHintsEnabled: () => boolean = () => false
) {
  const roster = createRootRoster(settingsDir);
  const changed = () => {
    try {
      notify();
    } catch {
      /* Notifications never undo committed workspace operations. */
    }
  };
  const durableChanged = () => {
    try {
      onDurableChange?.();
    } catch {
      /* Optional maintenance never undoes committed workspace metadata. */
    }
  };
  async function expansionConfirmation<T extends { current(): boolean }>(
    read: () => Promise<T | undefined>
  ) {
    const ticket = generation();
    const current = () => !suspended() && generation() === ticket;
    if (!current()) return;
    const proof = await read();
    if (!proof?.current() || !current()) return;
    return { ...proof, current: () => current() && proof.current() };
  }
  return {
    confirmExpansionIdentity: (path: string) =>
      expansionConfirmation(() => roster.confirmExpansionIdentity(path)),
    confirmExpansionRoster: () =>
      expansionConfirmation(() => roster.confirmExpansionRoster()),
    committed(
      event: Readonly<{
        paths: readonly string[];
        selectedPath?: string;
        explicitClear?: boolean;
      }>
    ) {
      const operation = event.explicitClear
        ? roster.clearExplicit()
        : roster.reconcile(event.paths, event.selectedPath);
      void operation.then((result) => {
        if (result.committed) durableChanged();
        changed();
      });
    },
    async request(input: unknown): Promise<RootRosterResponse> {
      if (!validRootRosterRequest(input))
        return {
          protocolVersion: 1,
          pending: [],
          readOnly: true,
          failure: "invalid",
        };
      const ticket = generation(),
        blocked = suspended();
      const result =
        input.op === "remove" && !blocked
          ? await roster.removePending(
              input.id,
              () => !suspended() && ticket === generation()
            )
          : await roster.read();
      if (result.committed) durableChanged();
      const current = () => {
        try {
          return (
            !blocked &&
            !suspended() &&
            ticket === generation() &&
            sessionHintsEnabled()
          );
        } catch {
          return false;
        }
      };
      const sessionHint = await readSessionAuthorizationHint(
        settingsDir,
        result.state,
        current
      ).catch(() => undefined);
      return {
        protocolVersion: 1,
        ...(sessionHint && current() ? { sessionHint } : {}),
        pending: result.state.pending,
        readOnly: result.state.readOnly,
        ...(input.op === "remove" && blocked
          ? { failure: "busy" as const }
          : result.state.failure
            ? { failure: result.state.failure }
            : {}),
      };
    },
    drain: () => roster.drain(),
    close: () => roster.close(),
  };
}
