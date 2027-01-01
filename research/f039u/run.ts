import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { deflateSync } from "node:zlib";

import { BACKGROUND_ENTER_UNITS } from "../../apps/desktop/src/client/background-parsing";
import { BomAwareParser } from "../../apps/desktop/src/client/bom-aware-parser";
import {
  estimateMarkdownTreeCost,
  MARKDOWN_DERIVED_TOTAL_BUDGET,
} from "../../apps/desktop/src/client/markdown-cache-cost";
import { documentMarkdownParser } from "../../apps/desktop/src/client/markdown-grammar";
import {
  decodeMarkdownTree,
  encodeMarkdownTree,
} from "../../apps/desktop/src/client/markdown-tree-wire";
import { MAX_DOCUMENT_BYTES } from "../../apps/desktop/src/shared/documents";
import { MAX_IMAGE_CACHE_BYTES } from "../../apps/desktop/src/shared/local-images";

// Generate local fixtures only in a fresh directory, never over an existing file.
const output = process.argv[2];
assert(output, "Specify a new fixture directory");
mkdirSync(output, { mode: 0o700 });
const parser = new BomAwareParser(documentMarkdownParser);
const paragraph =
  "**bold** [link](local.md) " + "abcdefghij ".repeat(21) + "\n\n";

function chunk(type: string, data: Buffer) {
  const bytes = Buffer.alloc(data.length + 12);
  bytes.writeUInt32BE(data.length);
  bytes.write(type, 4, "ascii");
  data.copy(bytes, 8);
  bytes.writeUInt32BE(Bun.hash.crc32(bytes.subarray(4, -4)), bytes.length - 4);
  return bytes;
}
function fixture(
  name: string,
  label: string,
  count: number,
  width: number,
  height: number,
  rgb: number[]
) {
  const header = Buffer.alloc(13);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height, 4);
  header[8] = 8;
  header[9] = 2;
  const row = Buffer.concat([
    Buffer.alloc(1),
    Buffer.alloc(width * 3, Buffer.from(rgb)),
  ]);
  const png = Buffer.concat([
    Buffer.from("89504e470d0a1a0a", "hex"),
    chunk("IHDR", header),
    chunk("IDAT", deflateSync(Buffer.alloc(row.length * height, row))),
    chunk("IEND", Buffer.alloc(0)),
  ]);
  const text =
    "# " +
    label +
    "长文\n\n![" +
    label +
    "图](" +
    name +
    ".png)\n\n" +
    paragraph.repeat(count) +
    "# " +
    label +
    "尾部\n\n末段\n";
  assert(
    text.length >= BACKGROUND_ENTER_UNITS &&
      Buffer.byteLength(text) <= MAX_DOCUMENT_BYTES
  );
  const tree = decodeMarkdownTree(encodeMarkdownTree(parser.parse(text)));
  assert.equal(tree.length, text.length);
  const treeBytes = estimateMarkdownTreeCost(tree).accountedBytes;
  const display = width * height * 4;
  const retained = display + Math.ceil(png.length / 3) * 8;
  for (const [ext, bytes] of [
    ["md", text],
    ["png", png],
  ] as const) {
    writeFileSync(join(output, name + "." + ext), bytes, {
      flag: "wx",
      mode: 0o600,
    });
  }
  return {
    name,
    paragraphs: count,
    documentBytes: Buffer.byteLength(text),
    pngBytes: png.length,
    treeBytes,
    retained,
    display,
  };
}
const green = fixture("main", "绿色", 2000, 64, 16, [50, 180, 90]);
const orange = fixture("orange", "橙色", 2100, 9600, 320, [240, 120, 30]);
const blue = fixture("blue", "蓝色", 2050, 4608, 160, [40, 90, 220]);
type Doc = typeof green;

// Reference arithmetic, not a simulation of WK, the image queue or GC.
function costs(activeOrVisible: Doc[], shown: Doc[]) {
  assert(shown.every((d) => activeOrVisible.includes(d)));
  const trees = activeOrVisible.reduce((sum, d) => sum + d.treeBytes, 0);
  const retained = shown.reduce((sum, d) => sum + d.retained, 0);
  const display = shown.reduce((sum, d) => sum + d.display, 0);
  return {
    trees,
    retained,
    display,
    total: trees + retained + display,
    treeOver: Math.max(0, trees - MARKDOWN_DERIVED_TOTAL_BUDGET),
    imageRemaining: MAX_IMAGE_CACHE_BYTES - retained - display,
  };
}
const all = [green, orange, blue];
const top = [green, orange];
const bottom = [green, blue];
const samples = {
  main: costs([green], [green]),
  blue: costs([blue], [blue]),
  orange: costs([orange], [orange]),
  pair: costs(top, top),
  pairBlueWaiting: costs([blue, orange], [orange]),
  blueWaiting: costs(all, top),
  collapsed: costs(bottom, bottom),
  orangeWaiting: costs(all, bottom),
  activeCollapsed: costs(all, bottom),
  closed: costs([], []),
};
assert(all.every((d) => d.treeBytes <= MARKDOWN_DERIVED_TOTAL_BUDGET));
assert(samples.pair.treeOver > 0 && samples.collapsed.treeOver > 0);
assert(Object.values(samples).every((s) => s.imageRemaining >= 0));
assert(costs(all, all).imageRemaining < 0);
process.stdout.write(
  JSON.stringify(
    {
      treeBudget: MARKDOWN_DERIVED_TOTAL_BUDGET,
      imageBudget: MAX_IMAGE_CACHE_BYTES,
      documents: all,
      samples,
    },
    null,
    2
  ) + "\n"
);
