import { fenceParser } from "./fence-grammar";
import {
  validFenceLanguages,
  validTexts,
  type FenceRequest,
} from "./fence-protocol";
import { encodeFenceSpans } from "./fence-spans";

self.onmessage = ({ data }: MessageEvent<FenceRequest>) => {
  if (
    !data ||
    !Number.isSafeInteger(data.id) ||
    data.id <= 0 ||
    !validTexts(data.texts) ||
    !validFenceLanguages(data.languages, data.texts.length)
  )
    throw new Error("Invalid fence request");
  const start = performance.now();
  const rows = encodeFenceSpans(data.texts, (index) =>
    fenceParser(data.languages[index])
  );
  const reply = { id: data.id, rows, ms: performance.now() - start };
  const transfer = rows.flatMap((row) => (row ? [row.buffer] : []));
  (self as unknown as Pick<Worker, "postMessage">).postMessage(reply, transfer);
};
