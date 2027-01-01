import { parseEditingMarkdown } from "./canonical-parser";
import { readingFenceLines, readingFenceValue } from "./reading-fence-lines";

// This fresh tree belongs only to the editor's copy menu worker. Keep the
// potentially large row checks off the UI thread and out of normal typing.
export function parseEditingCodeCopy(text: string) {
  const tree = parseEditingMarkdown(text);
  for (const node of tree.children) {
    if (node.type !== "code") continue;
    const from = node.position?.start.offset;
    if (from === undefined || text[from - 1] !== " ") continue;
    if (text[from] !== "~" && text[from] !== "`") continue;
    node.value = readingFenceValue(node, text, readingFenceLines(node, text));
  }
  return tree;
}
