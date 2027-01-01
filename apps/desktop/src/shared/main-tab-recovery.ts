import { isDocumentSnapshot } from "./document-snapshot";
import type { DocumentSnapshot } from "./documents";
import {
  MAIN_TAB_METADATA_MAX_TABS,
  validMainTabCheckpointViewport,
  type MainTabCheckpointViewport,
} from "./main-tab-checkpoint";
import { validRootRosterId } from "./root-roster";
import { WORKSPACE_MAX_ROOTS } from "./workspace";

type RecoveryRoots = readonly {
  root: string;
  generation: number;
  expectedRootId: string;
}[];
export type MainTabRecoveryRequest = {
  protocolVersion: 1;
  requestId: string;
} & (
  | { op: "open-standalone" }
  | { op: "open"; root: string; generation: number; expectedRootId: string }
  | { op: "open-multi"; roots: RecoveryRoots }
  | { op: "open-mixed"; roots: RecoveryRoots }
  | { op: "open-stepped"; roots: RecoveryRoots; total: number }
  | { op: "continue"; step: number }
  | { op: "finish"; adopted: boolean }
  | { op: "group-item"; index: number }
);
export type MainTabRecoveryResponse = {
  protocolVersion: 1;
  requestId: string;
} & (
  | {
      status: "ready";
      snapshot: DocumentSnapshot;
      mode: "editing" | "source";
      pinned: boolean;
      viewport?: MainTabCheckpointViewport;
    }
  | {
      status: "group";
      count: number;
      activeIndex: number;
      standaloneIndex?: number;
      standaloneIndices?: readonly number[];
    }
  | {
      status: "pending";
      selected: number;
      total: number;
      step: number;
      reason?: "busy" | "cancelled" | "unavailable";
    }
  | {
      status: "group-item";
      index: number;
      snapshot: DocumentSnapshot;
      mode: "editing" | "source";
      pinned: boolean;
      viewport?: MainTabCheckpointViewport;
    }
  | { status: "finished" | "cancelled" | "rejected" | "unknown" }
);
const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
export function validMainTabRecoveryRequest(
  v: unknown
): v is MainTabRecoveryRequest {
  if (
    !object(v) ||
    v.protocolVersion !== 1 ||
    typeof v.requestId !== "string" ||
    !v.requestId.length ||
    v.requestId.length > 80
  )
    return false;
  if (v.op === "open-standalone")
    return Object.keys(v).sort().join() === "op,protocolVersion,requestId";
  if (v.op === "continue")
    return (
      Object.keys(v).sort().join() === "op,protocolVersion,requestId,step" &&
      Number.isSafeInteger(v.step) &&
      Number(v.step) > 0
    );
  if (
    v.op === "open-multi" ||
    v.op === "open-mixed" ||
    v.op === "open-stepped"
  ) {
    if (
      Object.keys(v).sort().join() !==
        "op,protocolVersion,requestId,roots" +
          (v.op === "open-stepped" ? ",total" : "") ||
      !Array.isArray(v.roots) ||
      (v.op === "open-stepped" &&
        (!Number.isSafeInteger(v.total) ||
          Number(v.total) < 2 ||
          Number(v.total) + v.roots.length > MAIN_TAB_METADATA_MAX_TABS)) ||
      v.roots.length <
        (v.op === "open-stepped" ? 0 : v.op === "open-mixed" ? 1 : 2) ||
      v.roots.length > WORKSPACE_MAX_ROOTS
    )
      return false;
    const handles = new Set<string>();
    const identities = new Set<string>();
    for (const value of v.roots as unknown[]) {
      if (
        !object(value) ||
        Object.keys(value).sort().join() !== "expectedRootId,generation,root" ||
        typeof value.root !== "string" ||
        typeof value.expectedRootId !== "string" ||
        !validRootRosterId(value.root) ||
        !validRootRosterId(value.expectedRootId) ||
        !Number.isSafeInteger(value.generation) ||
        Number(value.generation) < 1 ||
        handles.has(value.root) ||
        identities.has(value.expectedRootId)
      )
        return false;
      handles.add(value.root);
      identities.add(value.expectedRootId);
    }
    return true;
  }
  if (v.op === "group-item")
    return (
      Object.keys(v).sort().join() === "index,op,protocolVersion,requestId" &&
      Number.isSafeInteger(v.index) &&
      Number(v.index) >= 0 &&
      Number(v.index) < MAIN_TAB_METADATA_MAX_TABS
    );
  if (v.op === "finish")
    return (
      Object.keys(v).sort().join() === "adopted,op,protocolVersion,requestId" &&
      typeof v.adopted === "boolean"
    );
  return (
    v.op === "open" &&
    Object.keys(v).sort().join() ===
      "expectedRootId,generation,op,protocolVersion,requestId,root" &&
    validRootRosterId(v.root) &&
    validRootRosterId(v.expectedRootId) &&
    Number.isSafeInteger(v.generation) &&
    Number(v.generation) >= 1
  );
}
export function validMainTabRecoveryResponse(
  v: unknown,
  requestId: string,
  source: boolean | "mixed" | "stepped" | "standalone-item" = false
): v is MainTabRecoveryResponse {
  if (!object(v) || v.protocolVersion !== 1 || v.requestId !== requestId)
    return false;
  if (v.status === "pending") {
    const reason = Object.prototype.hasOwnProperty.call(v, "reason");
    return (
      source === "stepped" &&
      Object.keys(v).sort().join() ===
        (reason
          ? "protocolVersion,reason,requestId,selected,status,step,total"
          : "protocolVersion,requestId,selected,status,step,total") &&
      (!reason ||
        v.reason === "busy" ||
        v.reason === "cancelled" ||
        v.reason === "unavailable") &&
      Number.isSafeInteger(v.step) &&
      Number(v.step) >= 1 &&
      Number.isSafeInteger(v.total) &&
      Number(v.total) >= 2 &&
      Number(v.total) <= MAIN_TAB_METADATA_MAX_TABS &&
      Number.isSafeInteger(v.selected) &&
      Number(v.selected) >= 0 &&
      Number(v.selected) < Number(v.total)
    );
  }
  if (v.status === "group")
    return (
      (source === "stepped"
        ? Object.keys(v).sort().join() ===
            "activeIndex,count,protocolVersion,requestId,standaloneIndices,status" &&
          validStandaloneIndices(v.standaloneIndices, Number(v.count)) &&
          v.standaloneIndices.length >= 2
        : source === "mixed"
          ? Object.keys(v).sort().join() ===
              "activeIndex,count,protocolVersion,requestId,standaloneIndex,status" &&
            Number.isSafeInteger(v.standaloneIndex) &&
            Number(v.standaloneIndex) >= 0 &&
            Number(v.standaloneIndex) < Number(v.count)
          : source === false &&
            Object.keys(v).sort().join() ===
              "activeIndex,count,protocolVersion,requestId,status") &&
      Number.isSafeInteger(v.count) &&
      Number(v.count) >= 2 &&
      Number(v.count) <= MAIN_TAB_METADATA_MAX_TABS &&
      Number.isSafeInteger(v.activeIndex) &&
      Number(v.activeIndex) >= 0 &&
      Number(v.activeIndex) < Number(v.count)
    );
  if (v.status === "ready" || v.status === "group-item")
    return (
      Object.keys(v).sort().join() ===
        (v.status === "ready"
          ? "mode,pinned,protocolVersion,requestId,snapshot,status"
          : "index,mode,pinned,protocolVersion,requestId,snapshot,status") +
          (Object.prototype.hasOwnProperty.call(v, "viewport")
            ? ",viewport"
            : "") &&
      (!Object.prototype.hasOwnProperty.call(v, "viewport") ||
        validMainTabCheckpointViewport(v.viewport)) &&
      (v.status === "ready" ||
        (Number.isSafeInteger(v.index) &&
          Number(v.index) >= 0 &&
          Number(v.index) < MAIN_TAB_METADATA_MAX_TABS)) &&
      isDocumentSnapshot(v.snapshot) &&
      source !== "mixed" &&
      source !== "stepped" &&
      v.snapshot.explicitStandalone === (source !== false) &&
      (source === false ||
        v.status === (source === true ? "ready" : "group-item")) &&
      (v.mode === "editing" || v.mode === "source") &&
      typeof v.pinned === "boolean"
    );
  return (
    Object.keys(v).sort().join() === "protocolVersion,requestId,status" &&
    (v.status === "finished" ||
      v.status === "rejected" ||
      v.status === "unknown" ||
      ((source === true || source === "mixed") && v.status === "cancelled"))
  );
}

export function validStandaloneIndices(
  value: unknown,
  count: number
): value is number[] {
  if (
    !Array.isArray(value) ||
    value.length > count ||
    value.length > MAIN_TAB_METADATA_MAX_TABS
  )
    return false;
  let last = -1;
  for (const index of value as unknown[]) {
    if (
      typeof index !== "number" ||
      !Number.isSafeInteger(index) ||
      index <= last ||
      index >= count
    )
      return false;
    last = index;
  }
  return true;
}
