"use client";

import {
  DEFAULT_PRIMARY,
  usePrimaryColor,
  useTheme,
  type Theme,
} from "@agentic-markdown/ui/components/theme-provider";
import { Button } from "@agentic-markdown/ui/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@agentic-markdown/ui/ui/select";
import type { ReactNode } from "react";
import { useTranslation } from "react-i18next";

import { useCommands } from "@/commands";
import {
  useFenceNumbers,
  useSourceWrapping,
} from "@/hooks/use-source-wrapping";
import { useUpdateMode } from "@/hooks/use-update-mode";
import type { UpdateMode } from "@/shared/updates";

import { PrimaryColorPicker } from "./primary-color-picker";
import { SettingsPage } from "./settings-page";

function SettingsRow({
  label,
  children,
}: {
  label: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex h-14 items-center justify-between gap-4">
      <span className="text-sm">{label}</span>
      {children}
    </div>
  );
}

function SettingsSection({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="flex flex-col gap-2">
      <h3 className="text-muted-foreground px-1 text-[0.6875rem] font-medium tracking-wider uppercase">
        {title}
      </h3>
      <div className="border-border/60 divide-border/60 bg-muted/15 divide-y rounded-xl border px-4">
        {children}
      </div>
    </section>
  );
}

function RowLabel({ title, hint }: { title: string; hint?: string }) {
  return (
    <span className="flex flex-col gap-0.5">
      {title}
      {hint ? (
        <span className="text-muted-foreground text-xs">{hint}</span>
      ) : null}
    </span>
  );
}

export function GeneralPage() {
  const wrapping = useSourceWrapping();
  const numbers = useFenceNumbers();
  const { t } = useTranslation("settings");
  const { t: tCommon } = useTranslation("common");
  const { theme, setTheme } = useTheme();
  const { executeCommand } = useCommands();
  const {
    mode: updateMode,
    isSaving: isUpdateModeSaving,
    change: setUpdateMode,
  } = useUpdateMode();
  const {
    primaryColor,
    resetPrimaryColor,
    resetPrimaryColorVersion,
    setPrimaryColor,
  } = usePrimaryColor();

  return (
    <SettingsPage title={t("general")} className="overflow-y-auto">
      <div className="flex flex-col gap-7 pb-2">
        <SettingsSection title="编辑器">
          <SettingsRow
            label={
              <RowLabel
                title="代码块行号"
                hint="在编辑模式和独立阅读窗口中显示顶层代码块的行号。"
              />
            }
          >
            <input
              type="checkbox"
              aria-label="代码块行号"
              checked={numbers.enabled}
              disabled={numbers.isSaving}
              onChange={(event) => {
                void numbers.change(event.target.checked);
              }}
            />
          </SettingsRow>
          {numbers.error && (
            <div role="status" className="text-destructive text-sm">
              {numbers.error}
              <button type="button" onClick={() => void numbers.retry()}>
                重新读取
              </button>
            </div>
          )}
          <SettingsRow
            label={
              <RowLabel
                title="源码自动换行"
                hint="仅普通源码模式；关闭后长行可横向滚动。"
              />
            }
          >
            <input
              type="checkbox"
              aria-label="源码自动换行"
              checked={wrapping.enabled}
              disabled={wrapping.isSaving}
              onChange={(event) => {
                void wrapping.change(event.target.checked);
              }}
            />
          </SettingsRow>
          {wrapping.error && (
            <div role="status" className="text-destructive text-sm">
              {wrapping.error}
              <button
                type="button"
                onClick={() => {
                  void wrapping.retry();
                }}
              >
                重新读取
              </button>
            </div>
          )}
        </SettingsSection>
        <SettingsSection title={t("appearance")}>
          <SettingsRow
            label={<RowLabel title={t("theme.title")} hint={t("theme.hint")} />}
          >
            <Select
              value={theme}
              onValueChange={(value) => setTheme(value as Theme)}
            >
              <SelectTrigger className="w-32" aria-label={t("theme.title")}>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="light">
                  {t("theme.options.light")}
                </SelectItem>
                <SelectItem value="dark">{t("theme.options.dark")}</SelectItem>
                <SelectItem value="system">
                  {t("theme.options.system")}
                </SelectItem>
              </SelectContent>
            </Select>
          </SettingsRow>
          <SettingsRow
            label={
              <RowLabel
                title={t("primaryColor.title")}
                hint={t("primaryColor.hint")}
              />
            }
          >
            <div className="flex items-center gap-2">
              {primaryColor !== DEFAULT_PRIMARY ? (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={resetPrimaryColor}
                >
                  {tCommon("actions.reset")}
                </Button>
              ) : null}
              <PrimaryColorPicker
                key={resetPrimaryColorVersion}
                value={primaryColor}
                onChange={setPrimaryColor}
              />
            </div>
          </SettingsRow>
        </SettingsSection>
        <SettingsSection title={t("updates.section")}>
          <SettingsRow
            label={
              <RowLabel title={t("updates.title")} hint={t("updates.hint")} />
            }
          >
            <div className="flex items-center gap-2">
              <Select
                value={updateMode}
                disabled={isUpdateModeSaving}
                onValueChange={(value) =>
                  void setUpdateMode(value as UpdateMode)
                }
              >
                <SelectTrigger
                  className="w-40"
                  aria-label={t("updates.ariaLabel")}
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="automatic">
                    {t("updates.options.automatic")}
                  </SelectItem>
                  <SelectItem value="manual">
                    {t("updates.options.manual")}
                  </SelectItem>
                  <SelectItem value="off">
                    {t("updates.options.off")}
                  </SelectItem>
                </SelectContent>
              </Select>
              <Button
                size="lg"
                disabled={updateMode === "off" || isUpdateModeSaving}
                onClick={() =>
                  executeCommand({ type: "checkForUpdates", args: {} })
                }
              >
                {t("updates.checkNow")}
              </Button>
            </div>
          </SettingsRow>
        </SettingsSection>
      </div>
    </SettingsPage>
  );
}
