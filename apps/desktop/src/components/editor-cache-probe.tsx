import { useState } from "react";

import { sampleEditorCaches } from "@/client/editor-cache-snapshot";
import type { FenceLanguageLab } from "@/client/fence-language-lab";
import type { ParserDecisions } from "@/client/parser-retention-lab";
import type { ParserReuseSample } from "@/client/parser-reuse-sample";
import type { RegionFenceSample } from "@/client/region-fence-sample";
import type { SourceHighlightSample } from "@/client/source-highlighting";
import type { TabSwitchTiming } from "@/client/tab-switch-timing";

function redraw(sample?: { before: number; kept: number; ms: number }) {
  return sample
    ? `${sample.before}→${sample.kept} / ${sample.ms.toFixed(2)} 毫秒`
    : "暂无";
}

type Sample = ReturnType<typeof sampleEditorCaches> & {
  decisions?: string[];
  reuse?: ReturnType<ParserReuseSample["read"]>;
  highlights?: ReturnType<SourceHighlightSample["read"]>;
  fences?: ReturnType<FenceLanguageLab["read"]>;
  region?: ReturnType<RegionFenceSample["read"]>;
  marks?: number[];
  parsed?: ReturnType<FenceLanguageLab["parsed"]>;
  background?: ReturnType<FenceLanguageLab["background"]>;
  timing?: ReturnType<TabSwitchTiming["read"]>;
};

// Keep the result local: sampling must not re-render editors or resize the panes.
export function EditorCacheProbe({
  controller,
  images,
  parserReuse,
  sourceHighlights,
  fences,
  regionFences,
  switchTiming,
  parserDecisions,
  buttonClass,
}: {
  controller: Parameters<typeof sampleEditorCaches>[0];
  images?: Parameters<typeof sampleEditorCaches>[1];
  parserReuse?: ParserReuseSample;
  sourceHighlights?: SourceHighlightSample;
  fences?: FenceLanguageLab;
  regionFences?: RegionFenceSample;
  switchTiming?: TabSwitchTiming;
  parserDecisions?: ParserDecisions;
  buttonClass: string;
}) {
  const [sample, setSample] = useState<Sample>();
  const [receipt, setReceipt] = useState("");
  return (
    <div className="flex min-w-0 flex-[1_1_15rem] items-center gap-2">
      {regionFences && (
        <button
          type="button"
          className={buttonClass + " shrink-0"}
          onMouseDown={(event) => event.preventDefault()}
          onClick={(event) => {
            const root = event.currentTarget.closest("main");
            const result = root && regionFences.repaint(root);
            setSample(undefined);
            setReceipt(
              result
                ? `上次触发时发送 ${result.sent}（脚本 ${result.scripts}，JSON ${result.json}，Python ${result.python}，CSS ${result.css}，共 ${result.units} 码元） · 未入队序号 ${result.deferred.join("/") || "无"} · 区间 ${result.marks.join("/")}`
                : "请先显示三篇文档，等每篇的高亮任务完成后再试。每篇限一至两块同种代码（JS、JSON、Python 或 CSS），只计入本次高亮范围。"
            );
          }}
        >
          三篇同时着色
        </button>
      )}
      <button
        type="button"
        className={buttonClass + " shrink-0"}
        onMouseDown={(event) => event.preventDefault()}
        onClick={(event) => {
          const root = event.currentTarget.closest("main");
          setSample({
            ...sampleEditorCaches(controller, images),
            reuse: parserReuse?.read(),
            highlights: sourceHighlights?.read(),
            fences: fences?.read(),
            region: regionFences?.read(),
            marks: root ? regionFences?.marks(root) : undefined,
            parsed: fences?.parsed(),
            background: fences?.background(),
            timing: switchTiming?.read(),
            decisions: parserDecisions?.read(),
          });
        }}
      >
        采样缓存
      </button>
      <output
        className="min-w-0 overflow-x-auto text-xs whitespace-nowrap tabular-nums"
        tabIndex={0}
      >
        {receipt && `${receipt} · `}
        {sample?.marks && `采样区间 ${sample.marks.join("/") || "无"} · `}
        {sample?.region &&
          `围栏线程创建/终止/发送 脚本 ${sample.region.javascript.created}/${sample.region.javascript.terminated}/${sample.region.javascript.sent} · JSON ${sample.region.json.created}/${sample.region.json.terminated}/${sample.region.json.sent} · Python ${sample.region.python.created}/${sample.region.python.terminated}/${sample.region.python.sent} · CSS ${sample.region.css.created}/${sample.region.css.terminated}/${sample.region.css.sent} · `}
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
        {sample?.fences &&
          ` · JS 围栏 ${sample.fences.status} · 需求视图 ${sample.fences.active} · 加载/复用 ${sample.fences.loads}/${sample.fences.hits}`}
        {sample?.parsed &&
          ` · 已解析块/码元/着色区间 ${sample.parsed.blocks}/${sample.parsed.units}/${sample.parsed.spans} · 失败 ${sample.parsed.failures}`}
        {sample?.background &&
          ` · 后台实例/在途/完成/失败 ${sample.background.live}/${sample.background.running}/${sample.background.completed}/${sample.background.failed} · 区间数组 ${sample.background.bytes} 字节 · 后台解析 ${sample.background.ms.toFixed(2)} 毫秒`}
        {sample?.background?.color &&
          ` · 着色标记 ${sample.background.marks} · 同步更新 ${sample.background.updateMs.toFixed(2)} 毫秒 · 密集回退 ${sample.background.limited} ${sample.background.limitedUnit} · 着色时行内偏移 ${sample.background.headOffset ?? "—"} · 最近带标记视口更新 ${redraw(sample.background.redraw?.scroll)} · 最近带标记编辑 ${redraw(sample.background.redraw?.edit)}`}
        {sample?.timing &&
          ` · 切换毫秒（激活/挂载/帧一/帧二） 完成 ${sample.timing.completed} · 中断 ${sample.timing.interrupted} · 最近 ${sample.timing.recent.map((row) => row.map((ms) => ms.toFixed(1)).join("/")).join(" ")}`}
        {sample?.decisions &&
          ` · 最近判断（树长/正文长度） ${sample.decisions.join(" · ") || "暂无"}`}
      </output>
    </div>
  );
}
