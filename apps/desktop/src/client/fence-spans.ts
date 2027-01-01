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
      const source = parser.needsLF ? text.replace(/\r\n?/g, "\n") : text;
      // Only CRLF changes length. Spans arrive in order, so walk the raw
      // text once, including CRLFs inside multiline strings.
      let raw = 0;
      let normalized = 0;
      function original(offset: number) {
        if (source.length === text.length) return offset;
        while (normalized < offset) {
          if (text[raw] === "\r" && text[raw + 1] === "\n") raw++;
          raw++;
          normalized++;
        }
        return raw;
      }
      const fields: number[] = [];
      let end = 0;
      visitFenceSpans(parser.parse(source), (from, to, style) => {
        const id = ids.get(
          parser.tokenStyle?.(source, from, to, style) ?? style
        );
        if (id === undefined || !validFenceRange(source, from, to, end))
          throw new Error("Unsupported fence span");
        end = to;
        fields.push(original(from), original(to), id);
      });
      return new Uint16Array(fields);
    } catch {
      return null;
    }
  });
}
