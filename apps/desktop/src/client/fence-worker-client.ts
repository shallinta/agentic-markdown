import {
  readFenceSpans,
  validTexts,
  validFenceLanguages,
  type FenceLanguage,
  type FenceRows,
  type FenceRequest,
  type Measurement,
} from "./fence-protocol";

export interface FenceWorker {
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  onmessageerror: ((event: MessageEvent<unknown>) => void) | null;
  postMessage(request: FenceRequest): void;
  terminate(): void;
}

export function createFenceWorkerClient(
  factory: () => FenceWorker,
  timeout = 5000
) {
  let worker: FenceWorker | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let sequence = 0;
  let state: "空闲" | "解析中" | "完成" | "失败" = "空闲";
  let ms = 0;
  function release() {
    clearTimeout(timer);
    timer = undefined;
    if (worker) {
      const previous = worker;
      worker = undefined;
      previous.onmessage = previous.onerror = previous.onmessageerror = null;
      previous.terminate();
    }
  }
  function cancel(dispose = false) {
    if (dispose || state === "解析中") release();
    state = "空闲";
    ms = 0;
  }
  return {
    cancel,
    read: () => ({ state, ms, live: !!worker }),
    run(
      texts: string[],
      publish: (result: Measurement, rows: FenceRows) => void,
      languages: FenceLanguage[],
      onFailure?: () => void
    ) {
      cancel();
      if (!validTexts(texts) || !validFenceLanguages(languages, texts.length)) {
        state = "失败";
        return;
      }
      const id = ++sequence;
      const submitted = texts.slice();
      state = "解析中";
      const current = () => sequence === id && state === "解析中";
      const fail = () => {
        if (!current()) return;
        release();
        state = "失败";
        onFailure?.();
      };
      try {
        const source = (worker ??= factory());
        source.onerror = source.onmessageerror = fail;
        source.onmessage = ({ data }) => {
          if (!current()) return;
          const checked = readFenceSpans(data, id, submitted);
          if (!checked) return fail();
          clearTimeout(timer);
          timer = undefined;
          source.onmessage = source.onerror = source.onmessageerror = null;
          state = "完成";
          ms = checked.ms;
          publish(checked.result, checked.rows);
        };
        timer = setTimeout(fail, timeout);
        source.postMessage({
          id,
          texts: submitted,
          languages: languages.slice(),
        });
      } catch {
        fail();
      }
    },
  };
}
