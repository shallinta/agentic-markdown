import { visitFenceSpans, type Grammar } from "./fence-measurement";
import {
  FENCE_STYLES,
  validFenceRange,
  validTexts,
  type FenceRows,
} from "./fence-protocol";

const ids = new Map<string, number>(FENCE_STYLES.map((name, i) => [name, i]));

// One entry per submitted body, including failures.
export function encodeFenceSpans(
  texts: string[],
  grammar: Grammar | ((index: number) => Grammar)
): FenceRows {
  if (!validTexts(texts)) throw new Error("Invalid fence texts");
  return texts.map((text, index) => {
    try {
      const parser = typeof grammar === "function" ? grammar(index) : grammar;
      const fields: number[] = [];
      let end = 0;
      visitFenceSpans(parser.parse(text), (from, to, style) => {
        const id = ids.get(style);
        if (id === undefined || !validFenceRange(text, from, to, end))
          throw new Error("Unsupported fence span");
        end = to;
        fields.push(from, to, id);
      });
      return new Uint16Array(fields);
    } catch {
      return null;
    }
  });
}
