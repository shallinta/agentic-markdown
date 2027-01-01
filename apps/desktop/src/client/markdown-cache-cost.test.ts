import { expect, test } from "bun:test";

import { NodeType, Tree, TreeBuffer, NodeSet } from "@lezer/common";

import { BomAwareParser } from "./bom-aware-parser";
import {
  estimateMarkdownTreeCost,
  estimateMarkdownTreeGroups,
  estimateMarkdownTreesCost,
  MARKDOWN_ACTIVE_TREE_BUDGET,
} from "./markdown-cache-cost";
import { documentMarkdownParser } from "./markdown-grammar";

test("cost counts shared child and backing store once, with estimated object cost separate", () => {
  const buffer = new Uint16Array([0, 0, 1, 4]);
  const set = new NodeSet([NodeType.none]);
  const a = new TreeBuffer(buffer, 1, set);
  const b = new TreeBuffer(buffer.subarray(0), 1, set);
  const tree = new Tree(NodeType.none, [a, a, b], [0, 1, 2], 3);
  const cost = estimateMarkdownTreeCost(tree);
  expect(cost.bufferBytes).toBe(8);
  expect(cost.estimatedObjectBytes).toBe(64 + 48 + 48 + 128 + 128);
  expect(cost.accountedBytes).toBe(
    cost.bufferBytes + cost.estimatedObjectBytes
  );
});

test("multiple roots share nodes and backing stores but not independent copies", () => {
  const buffer = new Uint16Array([0, 0, 1, 4]);
  const set = new NodeSet([NodeType.none]);
  const shared = new Tree(
    NodeType.none,
    [new TreeBuffer(buffer, 1, set)],
    [0],
    1
  );
  const root = (data: Uint16Array) =>
    new Tree(NodeType.none, [shared, new TreeBuffer(data, 1, set)], [0, 1], 2);
  const a = root(buffer.subarray(0));
  const b = root(buffer.slice());
  const cost = estimateMarkdownTreesCost([a, b, a, shared]);
  expect(cost.bufferBytes).toBe(16);
  expect(cost.estimatedObjectBytes).toBe(2 * 144 + 128 + 3 * 128);
  expect(cost.accountedBytes).toBe(816);
  expect(estimateMarkdownTreeGroups([[a], [b], [a, shared]])).toEqual([
    { bufferBytes: 8, estimatedObjectBytes: 528, accountedBytes: 536 },
    { bufferBytes: 8, estimatedObjectBytes: 272, accountedBytes: 280 },
    { bufferBytes: 0, estimatedObjectBytes: 0, accountedBytes: 0 },
  ]);
  expect(
    estimateMarkdownTreeGroups([[b], [], [a]]).map((c) => c.accountedBytes)
  ).toEqual([544, 0, 272]);
  expect(estimateMarkdownTreesCost([shared, b, a])).toEqual(cost);
  expect(estimateMarkdownTreesCost([a, a])).toEqual(
    estimateMarkdownTreeCost(a)
  );
  expect(estimateMarkdownTreesCost([]).accountedBytes).toBe(0);
});

test("dense trees can exceed soft budget without losing syntax or pretending a hard cap", () => {
  const raw = "**bold** [link](local.md) &amp; \\* ".repeat(16_000);
  const tree = new BomAwareParser(documentMarkdownParser).parse(raw);
  const cost = estimateMarkdownTreeCost(tree);
  expect(cost.accountedBytes).toBeGreaterThan(MARKDOWN_ACTIVE_TREE_BUDGET);
  expect(tree.length).toBe(raw.length);
  expect(tree.topNode.getChild("Paragraph")).not.toBeNull();
});
