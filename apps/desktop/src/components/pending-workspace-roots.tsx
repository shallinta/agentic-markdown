import type { WorkspaceRootRosterState } from "@/client/workspace-root-roster";
import type { RootRosterFailure } from "@/shared/root-roster";

const failureText: Record<RootRosterFailure, string> = {
  legacy: "上次目录记录使用旧格式，已保留原记录。",
  future: "上次目录记录来自较新版本，已保留原记录。",
  corrupt: "上次目录记录损坏，已保留原记录。",
  "too-large": "上次目录记录超过大小限制，已保留原记录。",
  io: "无法读取或保存上次目录记录，请重试。",
  capacity: "上次目录记录已满。移除一条待授权记录后可再保存。",
  invalid: "这条目录记录已不可用，请重新读取。",
  closed: "上次目录记录暂不可用，请重试。",
  "queue-full": "上次目录记录操作繁忙，请重试。",
  unknown: "未能确认上次目录记录已保存。",
  busy: "上次目录记录操作繁忙，请重试。",
};

const buttonClass =
  "hover:bg-muted focus-visible:outline-ring rounded border px-2 py-1 text-xs focus-visible:outline-2 disabled:opacity-50";

export function canClearPendingWorkspaceRoots(state: WorkspaceRootRosterState) {
  return state.pending.length > 0 && !state.readOnly && !state.busy;
}

export function PendingWorkspaceRoots({
  state,
  showSessionHint,
  preparingSession,
  fileProgress,
  restoreStandalone,
  disabled,
  canReselect,
  reselect,
  remove,
  refresh,
}: {
  state: WorkspaceRootRosterState;
  showSessionHint?: boolean;
  preparingSession?: boolean;
  fileProgress?: { selected: number; total: number; reason?: "busy" | "unavailable" | "cancelled" };
  restoreStandalone?: () => void;
  disabled: boolean;
  canReselect: boolean;
  reselect: (id: string) => void;
  remove: (id: string) => void;
  refresh: () => void;
}) {
  const hint = showSessionHint && !state.busy && !state.failure && !state.readOnly
    ? state.sessionHint : undefined;
  if (!state.pending.length && !state.failure && !hint) return null;
  const title = state.pending.length || state.failure ? "待重新授权的目录" : "会话记录";
  const actionsDisabled = disabled || state.busy || state.readOnly;
  const progress = fileProgress?.total === hint?.standaloneCount ? fileProgress : undefined;
  return (
    <section
      aria-label={title}
      className="flex shrink-0 flex-col gap-2"
    >
      <h2 className="text-sm font-medium">{title}</h2>
      {hint && (!hint.pendingRootIds.length && restoreStandalone ? (
        <div className="flex flex-wrap items-center gap-2">
          <p role="status" className="text-muted-foreground text-sm">
            {hint.standaloneCount > 1 ? (
              <>
                {progress?.reason === "unavailable" && "文件不匹配、重复或暂不可用，请重新选择。"}
                {progress?.reason === "busy" && "暂时无法选择文件，请稍后重试。"}
                {progress?.reason === "cancelled" && "已取消本次选择。"}
                {`独立文件已选 ${progress?.selected ?? 0}/${hint.standaloneCount}。请逐个选择上次的文件，选齐后一起恢复标签。`}
              </>
            ) : hint.rootCount
              ? "会话目录已选齐。请重新选择上次的独立文件，一起恢复所有标签和阅读位置。"
              : "上次打开了一个独立文件。请重新选择原文件，恢复标签和阅读位置。"}
          </p>
          <button type="button" className={buttonClass} disabled={actionsDisabled} onClick={restoreStandalone}>
            {hint.standaloneCount === 1 ? "重新选择并恢复标签" :
              progress?.selected ? "选择下一个独立文件" : "选择独立文件"}
          </button>
        </div>
      ) : (
        <p role="status" className="text-muted-foreground text-sm">
          {hint.rootCount > 0 && `会话中的目录已重新选择 ${hint.rootCount - hint.pendingRootIds.length}/${hint.rootCount}。`}
          {preparingSession ? "正在核对会话，请稍候。" : hint.pendingRootIds.length
            ? "选齐并扫描完会话目录后，可重新选择独立文件，一起恢复标签。"
            : `会话中有 ${hint.standaloneCount} 个独立文件，请使用「打开文件」逐个打开。`}
        </p>
      ))}
      {state.failure && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <p role="status">
            {state.readOnly && state.failure === "io"
              ? "无法读取上次目录记录，重新启动后可再检查。"
              : failureText[state.failure]}
          </p>
          {!state.readOnly && (
            <button
              type="button"
              className={buttonClass}
              disabled={actionsDisabled}
              onClick={refresh}
            >
              重新读取记录
            </button>
          )}
        </div>
      )}
      {state.pending.length > 0 && (
        <>
          <p className="text-muted-foreground text-sm">
            {state.readOnly
              ? "可使用「加入文件夹」打开目录。"
              : "请在系统选择器中选中原目录，以重新授权。"}
          </p>
          <ul className="max-h-44 space-y-2 overflow-y-auto">
            {state.pending.map(({ id, name, path }) => (
              <li
                key={id}
                className="flex flex-wrap items-center gap-2 rounded border p-2"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm break-all">{name}</p>
                  {hint?.pendingRootIds.includes(id) && (
                    <p className="text-muted-foreground text-xs">会话中的目录</p>
                  )}
                  <p className="text-muted-foreground text-xs break-all">
                    {path}
                  </p>
                </div>
                <button
                  type="button"
                  className={buttonClass}
                  aria-label={`重新选择目录 ${path}`}
                  disabled={!canReselect || actionsDisabled}
                  onClick={() => reselect(id)}
                >
                  重新选择
                </button>
                <button
                  type="button"
                  className={buttonClass}
                  aria-label={`移除目录记录 ${path}`}
                  disabled={actionsDisabled}
                  onClick={() => remove(id)}
                >
                  移除记录
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
