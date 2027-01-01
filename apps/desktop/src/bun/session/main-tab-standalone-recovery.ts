import { randomUUID } from "node:crypto";

import type { DocumentSnapshot } from "../../shared/documents";
import type { TrustedDocumentService } from "../documents";

import type { MainTabStandaloneSource } from "./main-tab-standalone-source";

type Documents = Pick<
  TrustedDocumentService,
  | "selectForRecovery"
  | "release"
  | "ownsRecoverySnapshot"
  | "currentRecoverySnapshot"
  | "verifyRecoverySnapshots"
>;
type Release = "released" | "unknown";
type Selection =
  | {
      status: "ready";
      snapshot: DocumentSnapshot;
      requestId: string;
      current(): boolean;
      release(): Promise<Release>;
    }
  | { status: "cancelled" | "unavailable" | "stale" | "unknown" };

/** Internal only. A pending picker may outlive the requesting window. */
export async function selectStandaloneForRecovery(
  documents: Documents,
  expected: MainTabStandaloneSource,
  callerCurrent: () => boolean,
  open?: Documents["selectForRecovery"]
): Promise<Selection> {
  const requestId = randomUUID();
  let live = true;
  const admitted = () => {
    try {
      live = live && callerCurrent() === true;
    } catch {
      live = false;
    }
    return live;
  };
  if (!admitted()) return { status: "stale" };
  let response;
  try {
    response = await (open ?? documents.selectForRecovery.bind(documents))(
      { protocolVersion: 1, requestId },
      expected,
      admitted
    );
  } catch {
    return { status: "unknown" };
  }
  const matches =
    response.protocolVersion === 1 && response.requestId === requestId;
  if (!response.ok || !response.snapshot)
    return {
      status: !matches
        ? "unknown"
        : !admitted()
          ? "stale"
          : response.ok
            ? "cancelled"
            : "unavailable",
    };
  const { snapshot } = response;
  if (!documents.ownsRecoverySnapshot(snapshot, requestId))
    return { status: "unknown" };
  let releasing: Promise<Release> | undefined;
  const release = () => {
    live = false;
    releasing ??= (async (): Promise<Release> => {
      try {
        if (!documents.ownsRecoverySnapshot(snapshot, requestId))
          return "unknown";
        const id = randomUUID();
        const result = await documents.release({
          protocolVersion: 1,
          requestId: id,
          handle: snapshot.handle,
        });
        return result.protocolVersion === 1 &&
          result.requestId === id &&
          result.ok &&
          result.snapshot === null
          ? "released"
          : "unknown";
      } catch {
        return "unknown";
      }
    })();
    return releasing;
  };
  if (!matches) {
    await release();
    return { status: "unknown" };
  }
  const current = () => {
    try {
      live =
        admitted() &&
        documents.currentRecoverySnapshot(snapshot, requestId) === true;
    } catch {
      live = false;
    }
    return live;
  };
  try {
    if (
      snapshot.explicitStandalone === true &&
      current() &&
      (await documents.verifyRecoverySnapshots([snapshot], () => {
        if (!admitted()) throw Error("STALE_SELECTION");
      })) &&
      current()
    )
      return { status: "ready", snapshot, requestId, current, release };
  } catch {
    /* Only this selection owns the new grant. */
  }
  return { status: (await release()) === "released" ? "stale" : "unknown" };
}
