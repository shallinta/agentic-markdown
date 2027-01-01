import type { RPCSchema } from "electrobun";

import type { Command, CommandAvailabilityMessage } from "./commands";
import type {
  DiscardRequest,
  DiscardResponse,
  ReloadCommitRequest,
  ReloadCommitResponse,
} from "./discard";
import type {
  DocumentErrorCode,
  DocumentHandleRequest,
  DocumentRequest,
  DocumentResponse,
  SaveDocumentRequest,
  SaveDocumentResponse,
  DocumentSavesSettledResponse,
  WriteCapabilityResponse,
} from "./documents";
import type { SupportedLocale } from "./i18n";
import type { PerfRequest, PerfResponse } from "./perf-lab";
import type { UpdateMode, UpdateStatusChangedPayload } from "./updates";

export interface ReadingSnapshotSource {
  handle: string;
  documentId: string;
  expectedRevision: number;
  expectedHash: string;
}

export interface BufferReadingSnapshotSource {
  kind: "buffer";
  data: string;
  source?: ReadingSnapshotSource;
}

export type OpenReadingSnapshotResponse =
  | { ok: true; submitted: true }
  | { ok: false; error: DocumentErrorCode | "UNAVAILABLE" };

export interface DesktopRPCType {
  bun: RPCSchema<{
    requests: {
      trashDocument: { params: import("./trash-document").TrashRequest; response: import("./trash-document").TrashResponse };
      beginMRUSession: { params: import("./document-mru").MRUEnvelope; response: import("./document-mru").MRUSessionResponse };
      recordDocumentActivation: { params: import("./document-mru").MRURecordRequest; response: import("./document-mru").MRUAck };
      resolveDocumentMRU: { params: import("./document-mru").MRUResolveRequest; response: import("./document-mru").MRUResolveResponse };
      removeStandalone: { params: import("./standalone-removal").RemovalRequest; response: import("./standalone-removal").RemovalResponse };
      removeFolderRoot: { params: import("./folder-removal").FolderRemovalRequest; response: import("./folder-removal").FolderRemovalResponse };
      revealDocument: { params: DocumentHandleRequest; response: DocumentResponse };
      openDefaultDocument: { params: DocumentHandleRequest; response: DocumentResponse };
      openReadingSnapshot: {
        params: ReadingSnapshotSource | BufferReadingSnapshotSource;
        response: OpenReadingSnapshotResponse;
      };
      recentFiles: {
        params: import("./recent-files").RecentRequest;
        response: import("./recent-files").RecentResponse;
      };
      mainTabRecovery: {
        params: import("./main-tab-recovery").MainTabRecoveryRequest;
        response: import("./main-tab-recovery").MainTabRecoveryResponse;
      };
      mainTabCheckpoint: {
        params: import("./main-tab-checkpoint").MainTabCheckpointRequest;
        response: import("./main-tab-checkpoint").MainTabCheckpointResponse;
      };
      workspaceRootRoster: {
        params: import("./root-roster").RootRosterRequest;
        response: import("./root-roster").RootRosterResponse;
      };
      workspaceExpansion: {
        params: import("./workspace-expansion").WorkspaceExpansionRequest;
        response: import("./workspace-expansion").WorkspaceExpansionResponse;
      };
      reopenRecentFile: {
        params: DocumentRequest & { id: string };
        response: DocumentResponse;
      };
      getFenceNumbers: {
        params: Record<string, never>;
        response: import("./source-wrapping").SourceWrappingResponse;
      };
      setFenceNumbers: {
        params: { enabled: boolean };
        response: import("./source-wrapping").SourceWrappingResponse;
      };
      getSourceWrapping: {
        params: Record<string, never>;
        response: import("./source-wrapping").SourceWrappingResponse;
      };
      setSourceWrapping: {
        params: { enabled: boolean };
        response: import("./source-wrapping").SourceWrappingResponse;
      };
      observeDocument: {
        params: import("./document-observation").ObservationRequest;
        response: { ok: boolean; requestId: string };
      };
      getSidebarLayout: {
        params: Record<string, never>;
        response: {
          ok: boolean;
          layout?: import("@agentic-markdown/shared/sidebar-layout").SidebarLayout;
        };
      };
      saveSidebarLayout: {
        params: import("@agentic-markdown/shared/sidebar-layout").SidebarLayout;
        response: { ok: boolean };
      };
      workspaceRequest: {
        params: import("./workspace").WorkspaceRequest;
        response: import("./workspace").WorkspaceResponse;
      };
      createMarkdown: {
        params: import("./create-markdown").CreateMarkdownRequest;
        response: import("./create-markdown").CreateMarkdownResponse;
      };
      duplicateMarkdown: {
        params: import("./create-markdown").CreateMarkdownRequest;
        response: import("./create-markdown").CreateMarkdownResponse;
      };
      createFolder: {
        params: import("./create-folder").CreateFolderRequest;
        response: import("./create-folder").CreateFolderResponse;
      };
      publishRasterPaste: {
        params: import("./raster-paste").RasterPasteRequest;
        response: import("./raster-paste").RasterPasteResponse;
      };
      getRasterPasteSequence: {
        params: Record<string, never>;
        response: import("./raster-paste").RasterPasteSequenceResponse;
      };
      openWorkspaceDocument: {
        params: import("./workspace").WorkspaceOpenRequest;
        response: DocumentResponse;
      };
      revealWorkspaceItem: {
        params: import("./workspace").WorkspaceRevealRequest;
        response: DocumentResponse;
      };
      openDefaultWorkspaceItem: {
        params: import("./workspace").WorkspaceDefaultOpenRequest;
        response: DocumentResponse;
      };
      readLocalImage: {
        params: import("./local-images").LocalImageRequest;
        response: import("./local-images").LocalImageResponse;
      };
      perfLabStatus: {
        params: Record<string, never>;
        response: { enabled: boolean; autorun: boolean };
      };
      perfLabRequest: { params: PerfRequest; response: PerfResponse };
      rasterPasteLab: {
        params: import("./raster-paste-lab").RasterPasteLabRequest;
        response: import("./raster-paste-lab").RasterPasteLabResponse;
      };
      searchLabRequest: {
        params: import("./search-lab").SearchLabRequest;
        response: import("./search-lab").SearchLabResponse;
      };
      contentSearchRequest: {
        params: import("./content-search").ContentSearchRequest;
        response: import("./content-search").ContentSearchResponse;
      };
      prepareContentSearchDocument: {
        params: import("./content-search").ContentSearchPrepareRequest;
        response: import("./content-search").ContentSearchPrepareResponse;
      };
      checkDocumentWriteCapability: {
        params: DocumentHandleRequest;
        response: WriteCapabilityResponse;
      };
      saveDocument: {
        params: SaveDocumentRequest;
        response: SaveDocumentResponse;
      };
      waitForDocumentSaves: {
        params: DocumentRequest;
        response: DocumentSavesSettledResponse;
      };
      selectDocument: { params: DocumentRequest; response: DocumentResponse };
      cancelDocument: { params: DocumentRequest; response: DocumentResponse };
      readDocument: {
        params: DocumentHandleRequest;
        response: DocumentResponse;
      };
      releaseDocument: {
        params: DocumentHandleRequest;
        response: DocumentResponse;
      };
      updateMode: { params: Record<string, never>; response: UpdateMode };
      setUpdateMode: { params: { mode: UpdateMode }; response: null };
      getLocale: {
        params: Record<string, never>;
        response: SupportedLocale;
      };
      setLocale: {
        params: { locale: SupportedLocale };
        response: null;
      };
      pendingInstalledVersion: {
        params: Record<string, never>;
        response: string | null;
      };
      isFullScreen: {
        params: Record<string, never>;
        response: { fullScreen: boolean };
      };
    };
    messages: {
      executeCommand: Command;
      commandAvailabilityChanged: CommandAvailabilityMessage;
    };
  }>;
  webview: RPCSchema<{
    requests: {
      prepareDiscard: { params: DiscardRequest; response: DiscardResponse };
      commitReload: {
        params: ReloadCommitRequest;
        response: ReloadCommitResponse;
      };
    };
    messages: {
      finishDiscard: { requestId: string };
      trashNotice: { reason: "exit-pending" };
      documentCapabilityChanged: { handle: string };
      recentFilesFailed: { reason: import("./recent-files").RecentFailure };
      workspaceRootRosterChanged: Record<string, never>;
      documentExternalChanged: import("./document-observation").ObservationEvent;
      contentSearchProgress: import("./content-search").ContentSearchProgress;
      updateStatusChanged: UpdateStatusChangedPayload;
      executeCommand: Command;
      fullScreenChanged: { fullScreen: boolean };
      localeChanged: { locale: SupportedLocale };
    };
  }>;
}
