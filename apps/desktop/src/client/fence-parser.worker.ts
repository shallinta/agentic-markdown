import { parser } from "@lezer/javascript";

import { measure, validTexts, type FenceRequest } from "./fence-measurement";

self.onmessage = ({ data }: MessageEvent<FenceRequest>) => {
  if (
    !data ||
    !Number.isSafeInteger(data.id) ||
    data.id <= 0 ||
    !validTexts(data.texts)
  )
    throw new Error("Invalid fence request");
  const start = performance.now();
  const result = measure(data.texts, parser);
  self.postMessage({ id: data.id, ...result, ms: performance.now() - start });
};
