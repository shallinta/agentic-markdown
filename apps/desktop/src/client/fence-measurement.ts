import type { Parser, Tree } from "@lezer/common";
import { classHighlighter, getStyleTags } from "@lezer/highlight";

import { empty } from "./fence-protocol";

export type Grammar = Pick<Parser, "parse">;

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
