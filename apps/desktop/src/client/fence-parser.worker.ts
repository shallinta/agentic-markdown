import { parser } from "@lezer/javascript";

import type { FenceRequest } from "./fence-measurement";
import { encodeFenceSpans } from "./fence-spans";

self.onmessage = ({ data }: MessageEvent<FenceRequest>) => {
  if (!data || !Number.isSafeInteger(data.id) || data.id <= 0)
    throw new Error("Invalid fence request");
  const start = performance.now();
  const rows = encodeFenceSpans(data.texts, parser);
  const reply = { id: data.id, rows, ms: performance.now() - start };
  const transfer = rows.flatMap((row) => (row ? [row.buffer] : []));
  (self as unknown as Pick<Worker, "postMessage">).postMessage(reply, transfer);
};
