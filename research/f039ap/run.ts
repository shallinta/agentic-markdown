import assert from "node:assert/strict";

import { ensureSyntaxTree } from "../../apps/desktop/node_modules/@codemirror/language/dist/index.js";
import {
  headingStructureReady,
  headingStructureSteps,
} from "../../apps/desktop/src/client/heading-structure";
import { MARKDOWN_DERIVED_TOTAL_BUDGET } from "../../apps/desktop/src/client/markdown-cache-cost";
import { measureMarkdownTrees } from "../../apps/desktop/src/client/markdown-tree-inventory";
import { trimLabParsers } from "../../apps/desktop/src/client/parser-retention-lab";
import { createRawEditorState } from "../../apps/desktop/src/client/raw-buffer";
import { MAX_IMAGE_CACHE_BYTES } from "../../apps/desktop/src/shared/local-images";

function complete(text: string) {
  let state = createRawEditorState(text);
  assert(ensureSyntaxTree(state, state.doc.length, 5000));
  state = state.update({}).state;
  const steps = headingStructureSteps(state);
  let next = steps.next();
  while (!next.done) next = steps.next();
  assert(next.value);
  return {
    state: state.update({ effects: headingStructureReady.of(next.value) })
      .state,
  };
}

function numbered(n: number, paragraph: (i: number) => string) {
  return Array.from({ length: n }, (_, i) => paragraph(i + 1)).join("\n\n");
}

const ids = [..."abcd"];
const editors = new Map(
  ids.map((id, i) => {
    const name = id.toUpperCase().repeat(5);
    const text = numbered(
      [24, 48, 80, 128][i],
      (n) => `# ${name} ${n}\n\n本地示例 **段落** ${n}`
    );
    return [id, complete(text + "\n")] as const;
  })
);
const paragraphs = numbered(68, (n) => `示例段落 ${n}`);
editors.set(
  "i",
  complete(
    `# 图片预算验证\n\n${paragraphs}\n\n![青绿色](teal.png)\n\n图片后文\n`
  )
);

const costs = new Map<string, number>();
for (const [id, editor] of editors) {
  const sample = measureMarkdownTrees(new Map([[id, editor]]), () => "active");
  costs.set(id, sample.accountedBytes + sample.indexBytesByRole.active);
}

// Compare complete parses only. Real activation and image loading are checked in WK.
const budgetWithImage = Math.min(
  MARKDOWN_DERIVED_TOTAL_BUDGET,
  MAX_IMAGE_CACHE_BYTES - 8 * Math.ceil(11499 / 3) - 8 * 2048 * 1527
);
function orders(rest: string[]): string[][] {
  if (!rest.length) return [[]];
  return rest.flatMap((id) =>
    orders(rest.filter((other) => other !== id)).map((tail) => [id, ...tail])
  );
}

// Highest bit = most recent. The largest feasible mask gives lexicographic
// priority, independently of the application's traversal and subtraction.
const estimates = new WeakMap<object, number>();
let checked = 0;
for (const order of orders(ids)) {
  const subsets = Array.from({ length: 1 << ids.length }, (_, mask) => {
    const kept = order.filter((_, i) => mask & (1 << (order.length - i - 1)));
    const bytes = kept.reduce(
      (sum, id) => sum + costs.get(id)!,
      costs.get("i")!
    );
    return { kept, bytes };
  }).reverse();
  const budgets = new Set([0, budgetWithImage, MARKDOWN_DERIVED_TOTAL_BUDGET]);
  for (const { bytes } of subsets) {
    budgets.add(bytes);
    budgets.add(bytes - 1);
  }
  for (const budget of budgets) {
    const expected = subsets.find((s) => s.bytes <= budget)?.kept ?? [];
    const paused: string[] = [];
    const retained = trimLabParsers(
      editors,
      ["i", ...order],
      (id) => id === "i",
      budget,
      (id) => paused.push(id),
      estimates
    );
    assert.deepEqual(
      paused.sort(),
      ids.filter((id) => !expected.includes(id))
    );
    assert.equal(retained, expected.length > 0);
    checked++;
    const key = order.join("");
    if (budget === budgetWithImage && (key === "dcba" || key === "bdca")) {
      assert.equal(expected.join(""), key === "dcba" ? "ca" : "ba");
      console.info(key, expected.join(""));
    }
  }
}
console.info({ costs: Object.fromEntries(costs), budgetWithImage, checked });
