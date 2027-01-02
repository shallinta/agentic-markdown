import { beforeEach, expect, mock, test } from "bun:test";

import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";

import type { UpdateMode } from "@/shared/updates";

let readyVersion: string | null = null;
let updateMode: UpdateMode = "automatic";
let locale: "en-US" | "zh-CN" = "en-US";

await mock.module("@/commands", () => ({
  useCommands: () => ({
    executeCommand: () => undefined,
    isCommandEnabled: () => true,
  }),
}));

await mock.module("@/components/update-status-provider", () => ({
  useUpdateStatus: () => ({ readyVersion }),
}));

await mock.module("@/hooks/use-update-mode", () => ({
  useUpdateMode: () => ({ mode: updateMode }),
}));

await mock.module("react-i18next", () => ({
  initReactI18next: {
    type: "3rdParty",
    init: () => undefined,
  },
  useTranslation: () => ({
    t: (key: string) => {
      const translations: Record<string, Record<string, string>> = {
        "en-US": {
          applyUpdateAndRestart: "Restart to Update",
          checkForUpdates: "Check for Updates...",
          empty: "No commands found.",
          searchPlaceholder: "Search commands...",
          toggleSidebar: "Toggle Sidebar",
        },
        "zh-CN": {
          applyUpdateAndRestart: "重新启动以更新",
          checkForUpdates: "检查更新…",
          empty: "未找到命令。",
          searchPlaceholder: "搜索命令…",
          toggleSidebar: "切换侧栏",
        },
      };
      return translations[locale]?.[key] ?? key;
    },
  }),
}));

await mock.module("@agentic-markdown/ui/ui/command", () => {
  const Wrapper = ({ children }: { children?: ReactNode }) => (
    <div>{children}</div>
  );
  return {
    Command: Wrapper,
    CommandDialog: Wrapper,
    CommandEmpty: Wrapper,
    CommandInput: () => <input aria-label="Search commands" />,
    CommandItem: ({
      children,
    }: {
      children?: ReactNode;
      onSelect?: () => void;
    }) => <div>{children}</div>,
    CommandList: Wrapper,
    CommandShortcut: Wrapper,
  };
});

const { CommandPalette } = await import("./command-palette");

beforeEach(() => {
  readyVersion = null;
  updateMode = "automatic";
  locale = "en-US";
});

function renderPalette() {
  return renderToStaticMarkup(
    <CommandPalette open onOpenChange={() => undefined} />
  );
}

test("source mode has no command palette entry", () => {
  expect(renderPalette()).not.toContain("toggleSourceMode");
  expect(renderPalette()).not.toContain("源码");
});

test("main window palette omits inline reading and retains normal document commands", () => {
  const markup = renderPalette();
  expect(markup).not.toContain("阅读主题：");
  expect(markup).not.toContain("切换编辑 / 阅读模式");
  expect(markup).not.toContain("在阅读窗口打开当前版本");
  expect(markup).not.toContain("toggleReadingMode");
  expect(markup).not.toContain("readingTheme");
  expect(markup).toContain("选择 Markdown 文件");
  expect(markup).toContain("切换全屏");
  expect(markup).toContain("修改代码块语言");
  expect(markup).not.toContain("editFenceLanguage");
  expect(markup).not.toContain("toggleMainWindowFullScreen");
});

test("hides restart command until an update is ready", () => {
  readyVersion = null;

  expect(renderPalette()).not.toContain("Restart to Update");
});

test("shows restart command when an update is ready", () => {
  readyVersion = "0.2.0";

  expect(renderPalette()).toContain("Restart to Update");
});

test("hides check command while update mode is off", () => {
  updateMode = "off";

  expect(renderPalette()).not.toContain("Check for Updates");
});

test("shows fixed Chinese product labels and shortcuts independently of locale", () => {
  expect(renderPalette()).toContain("切换侧栏");
  expect(renderPalette()).toContain("选择 Markdown 文件");
  expect(renderPalette()).toContain("⌘O");
  expect(renderPalette()).toContain("⌘B");
});

test("renders command labels and search copy in Chinese", () => {
  locale = "zh-CN";

  expect(renderPalette()).toContain("切换侧栏");
  expect(renderPalette()).not.toContain("Toggle Sidebar");
});
