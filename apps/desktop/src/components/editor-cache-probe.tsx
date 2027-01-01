import { useState } from "react";

import { sampleEditorCaches } from "@/client/editor-cache-snapshot";
import type { ParserDecisions } from "@/client/parser-retention-lab";
import type { ParserReuseSample } from "@/client/parser-reuse-sample";
import type { SourceHighlightSample } from "@/client/source-highlighting";
import type { TabSwitchTiming } from "@/client/tab-switch-timing";

type Sample = ReturnType<typeof sampleEditorCaches> & {
  decisions?: string[];
  reuse?: ReturnType<ParserReuseSample["read"]>;
  highlights?: ReturnType<SourceHighlightSample["read"]>;
  timing?: ReturnType<TabSwitchTiming["read"]>;
};

// Keep the result local: sampling must not re-render editors or resize the panes.
export function EditorCacheProbe({
  controller,
  images,
  parserReuse,
  sourceHighlights,
  switchTiming,
  parserDecisions,
  buttonClass,
}: {
  controller: Parameters<typeof sampleEditorCaches>[0];
  images?: Parameters<typeof sampleEditorCaches>[1];
  parserReuse?: ParserReuseSample;
  sourceHighlights?: SourceHighlightSample;
  switchTiming?: TabSwitchTiming;
  parserDecisions?: ParserDecisions;
  buttonClass: string;
}) {
  const [sample, setSample] = useState<Sample>();
  return (
    <div className="flex min-w-0 flex-[1_1_15rem] items-center gap-2">
      <button
        type="button"
        className={buttonClass + " shrink-0"}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() =>
          setSample({
            ...sampleEditorCaches(controller, images),
            reuse: parserReuse?.read(),
            highlights: sourceHighlights?.read(),
            timing: switchTiming?.read(),
            decisions: parserDecisions?.read(),
          })
        }
      >
        采样缓存
      </button>
      <output
        className="min-w-0 overflow-x-auto text-xs whitespace-nowrap tabular-nums"
        tabIndex={0}
      >
        {sample?.reuse &&
          `重挂累计 树复用 ${sample.reuse.treeHits}/${sample.reuse.trees} · 索引复用 ${sample.reuse.indexHits}/${sample.reuse.indexes} · `}
        {sample
          ? `${images ? "上次估算" : "仅解析"}（字节） 合计 ${sample.accountedBytes} · 需保留 ${sample.protectedBytes} · 后台独占 ${sample.backgroundOnlyBytes} · 活动及可见树 ${sample.visibleTreeBytes} · 活动及可见索引 ${sample.visibleIndexBytes} · 后台树 ${sample.backgroundTreeBytes} · 后台索引 ${sample.backgroundIndexBytes}`
          : "尚未采样"}
        {sample &&
          images &&
          ` · 图片保留 ${sample.retainedImageBytes} · 图片展示 ${sample.presentationBytes} · 另计预留 ${sample.reservedImageBytes} · 在途上限 ${sample.inflightLimitBytes}`}
        {sample?.highlights &&
          ` · 源码高亮 实例 ${sample.highlights.active} · 区间 ${sample.highlights.ranges} · 累计创建/销毁 ${sample.highlights.created}/${sample.highlights.destroyed}`}
        {sample?.timing &&
          ` · 切换毫秒（激活/挂载/帧一/帧二） 完成 ${sample.timing.completed} · 中断 ${sample.timing.interrupted} · 最近 ${sample.timing.recent.map((row) => row.map((ms) => ms.toFixed(1)).join("/")).join(" ")}`}
        {sample?.decisions &&
          ` · 最近判断（树长/正文长度） ${sample.decisions.join(" · ") || "暂无"}`}
      </output>
    </div>
  );
}
