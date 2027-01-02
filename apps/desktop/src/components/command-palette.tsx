"use client";

import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandInput,
  CommandItem,
  CommandList,
  CommandShortcut,
} from "@agentic-markdown/ui/ui/command";
import { useRef, useState } from "react";
import { useTranslation } from "react-i18next";

import { captureHistoryTarget } from "@/client/history-target";
import { FORMAT_UNAVAILABLE } from "@/client/inline-format";
import {
  canFormat,
  captureFormatTarget,
  isFormatCommand,
  prepareFenceLanguage,
  releaseFormatTarget,
  type FormatCapture,
} from "@/client/inline-format-input";
import { restorePaletteFocus } from "@/client/palette-focus";
import { useCommands } from "@/commands";
import { useUpdateStatus } from "@/components/update-status-provider";
import { useUpdateMode } from "@/hooks/use-update-mode";
import {
  COMMAND_META,
  PRODUCT_COMMANDS,
  type Command as AppCommand,
  type CommandType,
} from "@/shared/commands";

/**
 * The ⌘⇧P command palette. Lists every registered command (from
 * {@link COMMAND_META}) and runs the selected one. Commands are shown by
 * product labels and shortcuts. Pass `blacklist` to hide commands that
 * need context the palette can't provide (e.g. a file path).
 */
export function CommandPalette({
  open,
  onOpenChange,
  blacklist = [],
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  blacklist?: string[];
}) {
  const { executeCommand, isCommandEnabled } = useCommands();
  const previousFocus = useRef<HTMLElement | null>(null);
  const pendingCommand = useRef<CommandType | null>(null);
  // The close callback can outlive the render that captured the editor.
  const openedTarget = useRef<FormatCapture | undefined>(undefined);
  const [formatTarget, setFormatTarget] = useState<FormatCapture | undefined>();
  const [historyTarget, setHistoryTarget] = useState<string | undefined>(
    undefined
  );
  const { t } = useTranslation("commands");
  const { readyVersion } = useUpdateStatus();
  const { mode: updateMode } = useUpdateMode();
  const label = (type: CommandType): string => {
    if (type === "toggleSourceMode" || type === "cycleRecentTabs") return "";
    if (
      type === "openSourceSearch" ||
      type === "closeSourceSearch" ||
      type === "nextSourceMatch" ||
      type === "previousSourceMatch" ||
      type === "toggleSourceReplacement" ||
      type === "replaceSourceMatch" ||
      type === "replaceAllSourceMatches"
    )
      return "源码查找";
    if (isFormatCommand(type)) return PRODUCT_COMMANDS[type]!.label;
    if (
      type === "toggleMainWindowFullScreen" ||
      type === "readingThemePaper" ||
      type === "readingThemeInk" ||
      type === "openReadingSnapshot" ||
      type === "toggleHeadingFold" ||
      type === "toggleCodeFold" ||
      type === "editFenceLanguage" ||
      type === "toggleFrontmatterFold" ||
      type === "selectDocument" ||
      type === "selectFolder" ||
      type === "createMarkdown" ||
      type === "duplicateMarkdown" ||
      type === "createFolder" ||
      type === "quickOpen" ||
      type === "setRootHidden" ||
      type === "toggleReadingMode" ||
      type === "undoDocument" ||
      type === "redoDocument" ||
      type === "addSourceCursorAbove" ||
      type === "addSourceCursorBelow" ||
      type === "simplifySourceSelection" ||
      type === "continueList" ||
      type === "listSoftBreak" ||
      type === "indentSource" ||
      type === "dedentSource" ||
      type === "revealDocument" ||
      type === "revealWorkspaceItem" ||
      type === "moveWorkspaceRootUp" ||
      type === "moveWorkspaceRootDown" ||
      type === "removeStandaloneRoot" ||
      type === "removeFolderRoot" ||
      type === "trashDocument" ||
      type === "openDefaultWorkspaceItem" ||
      type === "openDefaultDocument" ||
      type === "reloadDocument" ||
      type === "saveDocument" ||
      type === "clearDocument" ||
      type === "closeDocument" ||
      type === "pinCurrentTab" ||
      type === "moveCurrentTabLeft" ||
      type === "moveCurrentTabRight" ||
      type === "unpinCurrentTab"
    )
      return PRODUCT_COMMANDS[type]!.label;
    return PRODUCT_COMMANDS[type]?.label ?? t(type);
  };

  const types = (Object.keys(COMMAND_META) as CommandType[]).filter(
    (type) =>
      COMMAND_META[type].palette !== false &&
      !blacklist.includes(type) &&
      (type !== "checkForUpdates" || updateMode !== "off") &&
      (type !== "applyUpdateAndRestart" || readyVersion !== null)
  );

  const run = (type: CommandType) => {
    if (!isCommandEnabled(type)) return;
    if (
      isFormatCommand(type) &&
      (!formatTarget || !canFormat(type, formatTarget))
    )
      return;
    pendingCommand.current = type;
    onOpenChange(false);
  };

  return (
    <CommandDialog
      open={open}
      onOpenChange={onOpenChange}
      title="命令面板"
      description="搜索名称，使用方向键选择并按 Enter 执行命令。"
      contentProps={{
        onOpenAutoFocus: () => {
          previousFocus.current =
            document.activeElement instanceof HTMLElement
              ? document.activeElement
              : null;
          pendingCommand.current = null;
          setHistoryTarget(captureHistoryTarget());
          openedTarget.current = captureFormatTarget();
          setFormatTarget(openedTarget.current);
        },
        onCloseAutoFocus: (event) => {
          event.preventDefault();
          const previous = previousFocus.current;
          restorePaletteFocus(previous);
          const type = pendingCommand.current;
          pendingCommand.current = null;
          const target = openedTarget.current;
          openedTarget.current = undefined;
          // Close focus restoration finishes before a command opens a new UI.
          if (type && (isFormatCommand(type) || type === "editFenceLanguage")) {
            queueMicrotask(() => {
              if (target) executeCommand({ type, args: target });
              releaseFormatTarget(target?.token);
            });
          } else if (type === "undoDocument" || type === "redoDocument") {
            const documentId = historyTarget;
            if (documentId)
              queueMicrotask(() =>
                executeCommand({ type, args: { documentId } })
              );
          } else if (type)
            queueMicrotask(() =>
              executeCommand({ type, args: {} } as AppCommand)
            );
          if (!type || (!isFormatCommand(type) && type !== "editFenceLanguage"))
            releaseFormatTarget(target?.token);
        },
      }}
    >
      <Command>
        <CommandInput placeholder="搜索命令…" />
        <CommandList>
          <CommandEmpty>未找到命令。</CommandEmpty>
          {types.map((type) => (
            <CommandItem
              key={type}
              value={label(type)}
              disabled={
                !isCommandEnabled(type) ||
                (type === "editFenceLanguage" &&
                  (!formatTarget || !prepareFenceLanguage(formatTarget))) ||
                (isFormatCommand(type) &&
                  (!formatTarget || !canFormat(type, formatTarget))) ||
                ((type === "undoDocument" || type === "redoDocument") &&
                  !historyTarget)
              }
              onSelect={() => run(type)}
            >
              {label(type)}
              {isFormatCommand(type) &&
                (!formatTarget || !canFormat(type, formatTarget)) && (
                  <span className="text-muted-foreground ml-2 text-xs">
                    {FORMAT_UNAVAILABLE}
                  </span>
                )}
              {PRODUCT_COMMANDS[type]?.shortcut && (
                <CommandShortcut>
                  {PRODUCT_COMMANDS[type]?.shortcut}
                </CommandShortcut>
              )}
            </CommandItem>
          ))}
        </CommandList>
      </Command>
    </CommandDialog>
  );
}
