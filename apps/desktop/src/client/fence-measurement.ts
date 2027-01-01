import type { Parser, Tree } from "@lezer/common";
import { classHighlighter, getStyleTags } from "@lezer/highlight";

export const FENCE_LIMIT = { blocks: 4, single: 2048, total: 4096 };
export type Grammar = Pick<Parser, "parse">;
export const empty = () => ({ blocks: 0, units: 0, spans: 0, failures: 0 });
export type Measurement = ReturnType<typeof empty>;
export interface FenceRequest {
  id: number;
  texts: string[];
}

export function validTexts(texts: unknown): texts is string[] {
  if (
    !Array.isArray(texts) ||
    !texts.length ||
    texts.length > FENCE_LIMIT.blocks
  )
    return false;
  let units = 0;
  for (const text of texts) {
    if (
      typeof text !== "string" ||
      !text.length ||
      text.length > FENCE_LIMIT.single
    )
      return false;
    units += text.length;
  }
  return units <= FENCE_LIMIT.total;
}

// A 2048-unit chain of additions already nests over 1000 nodes. Walk the
// standalone JS grammar iteratively so depth does not consume the worker stack.
// This grammar has no mounted languages or inherited styles.
export function visitJavaScriptSpans(
  tree: Tree,
  emit: (from: number, to: number, style: string) => void
) {
  const parents: string[] = [];
  let start = 0;
  let current = "";
  function change(at: number, next: string) {
    if (next === current) return;
    if (current && at > start) emit(start, at, current);
    start = at;
    current = next;
  }
  tree.iterate({
    enter(node) {
      if (node.from >= tree.length || !node.to) return false;
      const rule = getStyleTags(node);
      parents.push(current);
      change(node.from, (rule && classHighlighter.style(rule.tags)) || "");
    },
    leave(node) {
      change(node.to, parents.pop()!);
    },
  });
}

export function measure(texts: string[], parser: Grammar) {
  const result = empty();
  for (const text of texts) {
    try {
      const tree = parser.parse(text);
      let spans = 0;
      visitJavaScriptSpans(tree, () => {
        spans++;
      });
      result.blocks++;
      result.units += text.length;
      result.spans += spans;
    } catch {
      result.failures++;
    }
  }
  return result;
}
