import { visitJavaScriptSpans, type Grammar } from "./fence-measurement";
import { FENCE_STYLES, validTexts, type FenceRows } from "./fence-protocol";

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
      visitJavaScriptSpans(parser.parse(text), (from, to, style) => {
        const id = ids.get(style);
        if (id === undefined || fields.length >= text.length * 3)
          throw new Error("Unsupported fence span");
        fields.push(from, to, id);
      });
      return new Uint16Array(fields);
    } catch {
      return null;
    }
  });
}
