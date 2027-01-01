import { useState } from "react";

import { sampleEditorCaches } from "@/client/editor-cache-snapshot";

type Sample = ReturnType<typeof sampleEditorCaches>;

// Keep the result local: sampling must not re-render editors or resize the panes.
export function EditorCacheProbe({
  controller,
  images,
  buttonClass,
}: {
  controller: Parameters<typeof sampleEditorCaches>[0];
  images: Parameters<typeof sampleEditorCaches>[1];
  buttonClass: string;
}) {
  const [sample, setSample] = useState<Sample>();
  return (
    <div className="flex min-w-0 flex-[1_1_15rem] items-center gap-2">
      <button
        type="button"
        className={buttonClass + " shrink-0"}
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => setSample(sampleEditorCaches(controller, images))}
      >
        采样缓存
      </button>
      <output
        className="min-w-0 overflow-x-auto text-xs whitespace-nowrap tabular-nums"
        tabIndex={0}
      >
        {sample
          ? `上次估算（字节） 合计 ${sample.accountedBytes} · 需保留 ${sample.protectedBytes} · 后台独占 ${sample.backgroundOnlyBytes} · 活动及可见树 ${sample.visibleTreeBytes} · 活动及可见索引 ${sample.visibleIndexBytes} · 后台树 ${sample.backgroundTreeBytes} · 后台索引 ${sample.backgroundIndexBytes} · 图片保留 ${sample.retainedImageBytes} · 图片展示 ${sample.presentationBytes} · 另计预留 ${sample.reservedImageBytes} · 在途上限 ${sample.inflightLimitBytes}`
          : "尚未采样"}
      </output>
    </div>
  );
}
