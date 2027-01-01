import {
  validTexts,
  type FenceRequest,
  type Measurement,
} from "./fence-measurement";

export interface FenceWorker {
  onmessage: ((event: MessageEvent<unknown>) => void) | null;
  onerror: ((event: ErrorEvent) => void) | null;
  onmessageerror: ((event: MessageEvent<unknown>) => void) | null;
  postMessage(request: FenceRequest): void;
  terminate(): void;
}

type Reply = Measurement & { id: number; ms: number };
function validReply(
  value: unknown,
  id: number,
  lengths: number[]
): value is Reply {
  if (!value || typeof value !== "object") return false;
  const r = value as Reply;
  if (
    r.id !== id ||
    !Number.isFinite(r.ms) ||
    r.ms < 0 ||
    ![r.blocks, r.units, r.spans, r.failures].every(
      (n) => Number.isSafeInteger(n) && n >= 0
    ) ||
    r.blocks + r.failures !== lengths.length ||
    r.spans > r.units
  )
    return false;
  // With at most four blocks we can verify the successful subset without
  // retaining any body string or receiving individual offsets.
  for (let mask = 0; mask < 1 << lengths.length; mask++) {
    let blocks = 0,
      units = 0;
    for (let i = 0; i < lengths.length; i++) {
      if (mask & (1 << i)) {
        blocks++;
        units += lengths[i];
      }
    }
    if (blocks === r.blocks && units === r.units) return true;
  }
  return false;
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
    run(texts: string[], publish: (result: Measurement) => void) {
      cancel();
      if (!validTexts(texts)) {
        state = "失败";
        return;
      }
      const id = ++sequence;
      const lengths = texts.map((text) => text.length);
      state = "解析中";
      const current = () => sequence === id && state === "解析中";
      const fail = () => {
        if (!current()) return;
        release();
        state = "失败";
      };
      try {
        const source = (worker ??= factory());
        source.onerror = source.onmessageerror = fail;
        source.onmessage = ({ data }) => {
          if (!current()) return;
          if (!validReply(data, id, lengths)) return fail();
          clearTimeout(timer);
          timer = undefined;
          source.onmessage = source.onerror = source.onmessageerror = null;
          state = "完成";
          ms = data.ms;
          const { blocks, units, spans, failures } = data;
          publish({ blocks, units, spans, failures });
        };
        timer = setTimeout(fail, timeout);
        source.postMessage({ id, texts });
      } catch {
        fail();
      }
    },
  };
}
