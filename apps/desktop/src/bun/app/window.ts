import {
  DEFAULT_WINDOW_FRAME,
  getWindowFrame,
  getWindowFullScreen,
  getWindowMaximized,
  getWindowZoom,
  loadWindowState,
} from "@agentic-markdown/shared/server";
import { BrowserWindow, Updater } from "electrobun/bun";

import {
  PACKAGED_VIEW_URL,
  SHELL_PRELOAD,
  shellNavigationRules,
} from "../../security/shell-policy";
import type { Command } from "../../shared/commands";
import { logEvent } from "../logging";
import type { MainWindowRPC } from "../rpc";
import { rasterPasteLabEnabled } from "../rpc/raster-paste-lab";

import { registerMenuActions } from "./menu";
import {
  attachWindowStates,
  type WindowStatePersistence,
} from "./window-state";

const DEV_SERVER_PORT = 5173;
const DEV_SERVER_URL = `http://localhost:${DEV_SERVER_PORT}`;

async function getMainViewUrl(): Promise<string> {
  const channel = await Updater.localInfo.channel();
  if (channel === "dev") {
    try {
      await fetch(DEV_SERVER_URL, { method: "HEAD" });
      logEvent("window.development_server");
      return DEV_SERVER_URL;
    } catch {
      // Fall back to the bundled shell when the development server is absent.
    }
  }
  logEvent("window.packaged_assets");
  return PACKAGED_VIEW_URL;
}

export interface ManagedMainWindow {
  getSidebar: WindowStatePersistence["getSidebar"];
  saveSidebar: WindowStatePersistence["saveSidebar"];
  window: BrowserWindow;
  saveZoom: WindowStatePersistence["saveZoom"];
  flushState: WindowStatePersistence["flush"];
}

export async function createMainWindow({
  rpc,
  readerSnapshotEnabled,
  executeCommand,
  onWindowCreated,
  onFullScreenChange,
}: {
  rpc: MainWindowRPC;
  readerSnapshotEnabled?: boolean;
  executeCommand: (command: Command, window: BrowserWindow) => void;
  onWindowCreated?: (window: BrowserWindow) => void;
  onFullScreenChange?: (isFullScreen: boolean) => void;
}): Promise<ManagedMainWindow> {
  const url = await getMainViewUrl();
  const labPreload =
    process.env.AGENTIC_MARKDOWN_PERF_LAB === "1"
      ? `;globalThis.__AGENTIC_MARKDOWN_PERF_LAB__ = { enabled: true, autorun: ${process.env.AGENTIC_MARKDOWN_PERF_AUTO === "1"}, editorProbe: ${process.env.AGENTIC_MARKDOWN_PERF_EDITOR === "1"}, denseProbe: ${process.env.AGENTIC_MARKDOWN_PERF_DENSE === "1"}, responsiveProbe: ${process.env.AGENTIC_MARKDOWN_PERF_RESPONSIVE === "1"}, parserWorkProbe: ${process.env.AGENTIC_MARKDOWN_PERF_PARSER_WORK === "1"}, openDocumentProbe: ${process.env.AGENTIC_MARKDOWN_PERF_OPEN === "1"}, canonicalProbe: ${process.env.AGENTIC_MARKDOWN_CANONICAL_LAB === "1"}, securityProbe: ${process.env.AGENTIC_MARKDOWN_SECURITY_LAB === "1"}, layoutProbe: ${process.env.AGENTIC_MARKDOWN_LAYOUT_LAB === "1"} };`
      : "";
  // The performance lab replaces the main page and changes worker setup.
  // Compare ordinary windows with all their usual workers instead.
  const parserMode = process.env.AGENTIC_MARKDOWN_MAIN_PARSER_LAB;
  const parserPreload =
    !labPreload && url === PACKAGED_VIEW_URL &&
    (parserMode === "baseline" || parserMode === "retain" ||
      parserMode === "grace" || parserMode === "grace-multi" ||
      parserMode === "fence-worker" || parserMode === "fence-color" ||
      parserMode === "fence-reuse" || parserMode === "fence-bounded" ||
      parserMode === "fence-lines")
      ? `;globalThis.__AGENTIC_MARKDOWN_MAIN_PARSER_LAB__ = "${parserMode}";`
      : "";
  const windowState = await loadWindowState();
  const savedFrame = getWindowFrame(windowState) ?? DEFAULT_WINDOW_FRAME;
  const savedZoom = getWindowZoom(windowState) ?? 1;

  const window = new BrowserWindow({
    title: "Agentic Markdown",
    url,
    navigationRules: shellNavigationRules(url),
    preload:
      SHELL_PRELOAD +
      labPreload +
      parserPreload +
      (url === PACKAGED_VIEW_URL && !labPreload && !parserPreload &&
        process.env.AGENTIC_MARKDOWN_FENCE_NUMBERS_LAB === "1"
        ? ";globalThis.__AGENTIC_MARKDOWN_FENCE_NUMBERS_LAB__ = true;"
        : "") +
      (url === PACKAGED_VIEW_URL && process.env.AGENTIC_MARKDOWN_PERF_LAB === "1" &&
        process.env.AGENTIC_MARKDOWN_REGION_DOCUMENT_LAB === "1"
        ? ";globalThis.__AGENTIC_MARKDOWN_REGION_DOCUMENT_LAB__ = true;" +
          (process.env.AGENTIC_MARKDOWN_REGION_FENCE_LAB === "1"
            ? ";globalThis.__AGENTIC_MARKDOWN_PERF_LAB__.regionFenceProbe = true;"
            : "")
        : "") +
      (url === PACKAGED_VIEW_URL && rasterPasteLabEnabled()
        ? ";globalThis.__AGENTIC_MARKDOWN_PERF_LAB__.rasterPasteProbe = true;"
        : "") +
      (process.env.AGENTIC_MARKDOWN_SEARCH_LAB === "1"
        ? ";globalThis.__AGENTIC_MARKDOWN_SEARCH_LAB__ = true;"
        : "") +
      (process.env.AGENTIC_MARKDOWN_EDITOR_FAULT_LAB === "1"
        ? ";globalThis.__AGENTIC_MARKDOWN_EDITOR_FAULT_LAB__ = true;"
        : "") +
      (readerSnapshotEnabled === true && url === PACKAGED_VIEW_URL
        ? ";globalThis.__AGENTIC_MARKDOWN_READER_SNAPSHOT_ENABLED__ = true;"
        : ""),
    titleBarStyle: "hiddenInset",
    rpc,
    trafficLightOffset: { x: 2, y: 16 },
    frame: savedFrame,
  });
  onWindowCreated?.(window);

  const statePersistence = attachWindowStates(window, {
    sidebar: windowState.sidebar,
    isMaximized: getWindowMaximized(windowState),
    isFullScreen: getWindowFullScreen(windowState),
    zoom: savedZoom,
    onFullScreenChange,
  });
  registerMenuActions(window, executeCommand);
  return {
    getSidebar: statePersistence.getSidebar,
    saveSidebar: statePersistence.saveSidebar,
    window,
    saveZoom: (zoom) => statePersistence.saveZoom(zoom),
    flushState: () => statePersistence.flush(),
  };
}
