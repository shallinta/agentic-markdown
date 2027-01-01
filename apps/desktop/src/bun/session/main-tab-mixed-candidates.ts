import { MAIN_TAB_METADATA_MAX_TABS } from "../../shared/main-tab-checkpoint";
import { validRootRosterId } from "../../shared/root-roster";
import { WORKSPACE_MAX_ROOTS } from "../../shared/workspace";
import type { TrustedDocumentService } from "../documents";
import type { TrustedWorkspaceService } from "../workspace";

import type {
  MainTabGroupRecoveryDependencies,
  MainTabMultiRootRecoveryInput,
} from "./main-tab-group-recovery";
import type { MixedMainTabRow } from "./main-tab-mixed-metadata";
import type { createMixedMainTabCheckpointMetadataStore } from "./main-tab-mixed-metadata-store";
import type { MainTabStandaloneIdentity } from "./main-tab-standalone-source";

interface Dependencies {
  store: Pick<
    ReturnType<typeof createMixedMainTabCheckpointMetadataStore>,
    "readObserved"
  >;
  workspace: Pick<TrustedWorkspaceService, "captureMainTabCandidates">;
  documents: Pick<TrustedDocumentService, "captureContentSearchBindings">;
  roster: MainTabGroupRecoveryDependencies["roster"];
}
type Root = MainTabMultiRootRecoveryInput["roots"][number];
const isArray = (value: unknown): boolean => Array.isArray(value);
type Candidate = Pick<
  MixedMainTabRow,
  "mode" | "pinned" | "position" | "fingerprint"
> &
  (
    | { kind: "root"; root: string; generation: number; entry: string }
    | { kind: "standalone"; identity: MainTabStandaloneIdentity }
  );

export type MixedMainTabCandidates =
  | {
      status: "ready";
      tabs: readonly Candidate[];
      activeIndex: number;
      current(): boolean;
    }
  | { status: "invalid" | "stale" | "unavailable" };

/** Bun only. Resolve scan entries and existing grants, never open a saved path.
 * Candidates still need a fresh document check when actually opened. */
export async function resolveMixedMainTabCandidates(
  { store, workspace, documents, roster }: Dependencies,
  input: {
    roots: readonly Root[];
    standalone: readonly MainTabStandaloneIdentity[];
  },
  signal?: AbortSignal
): Promise<MixedMainTabCandidates> {
  const proofs: { current(): boolean }[] = [];
  let live = true;
  const admitted = () => {
    try {
      live =
        live &&
        !signal?.aborted &&
        proofs.every((proof) => proof.current() === true);
    } catch {
      live = false;
    }
    return live;
  };
  const check = () => {
    if (!admitted()) throw Error("STALE_SESSION_CANDIDATES");
  };
  try {
    check();
    if (
      !isArray(input.roots) ||
      !isArray(input.standalone) ||
      input.roots.length > WORKSPACE_MAX_ROOTS ||
      input.roots.length + input.standalone.length > MAIN_TAB_METADATA_MAX_TABS
    )
      return { status: "invalid" };
    const roots = new Map<
      string,
      {
        root: string;
        generation: number;
        scope: NonNullable<
          ReturnType<typeof workspace.captureMainTabCandidates>
        >;
      }
    >();
    const handles = new Set<string>();
    for (const { root, generation, expectedRootId } of input.roots) {
      if (
        !validRootRosterId(root) ||
        !validRootRosterId(expectedRootId) ||
        !Number.isSafeInteger(generation) ||
        generation < 1 ||
        roots.has(expectedRootId) ||
        handles.has(root)
      )
        return { status: "invalid" };
      const scope = workspace.captureMainTabCandidates(root, generation);
      if (!scope) return { status: "unavailable" };
      proofs.push(scope);
      roots.set(expectedRootId, { root, generation, scope });
      handles.add(root);
    }
    const files: MainTabStandaloneIdentity[] = [];
    for (const { handle, documentId, revision, hash } of input.standalone) {
      if (!validRootRosterId(handle) || handles.has(handle))
        return { status: "invalid" };
      handles.add(handle);
      files.push({ handle, documentId, revision, hash });
    }
    // Capture all participants before the first await, including files selected
    // independently under a directory that has since been authorized.
    const captured = documents.captureContentSearchBindings(
      files.map((file) => file.handle)
    );
    if (captured?.bindings.length !== files.length)
      return { status: "unavailable" };
    proofs.push(captured);
    const byPath = new Map<string, number>();
    for (const [index, file] of files.entries()) {
      const binding = captured.bindings[index];
      if (
        !binding ||
        binding.scope ||
        !binding.verifyStandalone ||
        binding.handle !== file.handle ||
        binding.documentId !== file.documentId ||
        binding.revision !== file.revision ||
        binding.hash !== file.hash ||
        byPath.has(binding.path)
      )
        return { status: "unavailable" };
      byPath.set(binding.path, index);
    }
    check();
    const observed = await store.readObserved();
    check();
    if (observed.status !== "valid" || observed.data.activeIndex === null)
      return { status: "unavailable" };
    proofs.push(observed);
    const saved = observed.data.tabs;
    if (
      new Set(saved.map((tab) => tab.fingerprint)).size !== saved.length ||
      saved.filter((tab) => tab.kind === "standalone").length !==
        files.length ||
      new Set(saved.flatMap((tab) => (tab.kind === "root" ? [tab.rootId] : [])))
        .size !== roots.size
    )
      return { status: "unavailable" };
    for (const [id, { scope }] of roots) {
      check();
      const proof = await roster.confirmExpansionIdentity(scope.path);
      check();
      if (proof?.id !== id) return { status: "unavailable" };
      proofs.push(proof);
    }
    const tabs: Candidate[] = [];
    for (const tab of saved) {
      check();
      const { mode, pinned, position, fingerprint } = tab;
      const metadata = {
        mode,
        pinned,
        fingerprint,
        ...(position ? { position } : {}),
      };
      if (tab.kind === "root") {
        const grant = roots.get(tab.rootId);
        if (!grant) return { status: "unavailable" };
        const entry = await grant.scope.resolve(
          tab.relativePath,
          fingerprint,
          check
        );
        check();
        if (!entry || handles.has(entry)) return { status: "unavailable" };
        handles.add(entry);
        tabs.push({
          ...metadata,
          kind: "root",
          root: grant.root,
          generation: grant.generation,
          entry,
        });
      } else {
        const index = byPath.get(tab.path);
        if (index === undefined) return { status: "unavailable" };
        const binding = captured.bindings[index];
        if (!binding?.verifyStandalone || binding.fingerprint !== fingerprint)
          return { status: "unavailable" };
        await binding.verifyStandalone(check);
        check();
        tabs.push({ ...metadata, kind: "standalone", identity: files[index] });
      }
    }
    const current = () => admitted() && observed.exactCurrent();
    if (!current()) return { status: "stale" };
    return {
      status: "ready",
      tabs,
      activeIndex: observed.data.activeIndex,
      current,
    };
  } catch {
    return { status: admitted() ? "unavailable" : "stale" };
  }
}
