import { expect, test } from "bun:test";

import { classHighlighter, highlightTree } from "@lezer/highlight";
import { parser } from "@lezer/javascript";

import { FENCE_STYLES, readFenceSpans } from "./fence-protocol";
import { encodeFenceSpans } from "./fence-spans";

test("local offsets and style ids round-trip across the Worker boundary", async () => {
  const worker = new Worker(
    new URL("./fence-parser.worker.ts", import.meta.url)
  );
  try {
    const texts = [
      'const 标题 = "中文🙂"; // note'.padEnd(3072) + "\nconst end = 42;",
      "class A { #a = 3; f() { return this.#a++ } }",
      "let obj = {a: true, b: /x/g}; label: for(;;) break label;",
      "`abc ${obj.a} ${new A().f()}`",
    ];
    const payload = await new Promise<unknown>((resolve, reject) => {
      worker.onerror = reject;
      worker.onmessage = (event) => resolve(event.data);
      worker.postMessage({
        id: 5,
        texts,
        languages: texts.map(() => "javascript"),
      });
    });
    const checked = readFenceSpans(payload, 5, texts)!;
    expect(checked.result.blocks).toBe(texts.length);
    for (const [i, text] of texts.entries()) {
      const expected: [number, number, string][] = [];
      highlightTree(parser.parse(text), classHighlighter, (...span) =>
        expected.push(span)
      );
      const row = checked.rows[i]!;
      const actual: [number, number, string][] = [];
      for (let j = 0; j < row.length; j += 3) {
        actual.push([row[j], row[j + 1], FENCE_STYLES[row[j + 2]]]);
      }
      expect(actual).toEqual(expected);
    }
  } finally {
    worker.terminate();
  }
});

test("dense operators fit the exact byte bound, zero spans and failures stay distinct", () => {
  const texts = ["1+".repeat(1024), "1+".repeat(1024)];
  const rows = encodeFenceSpans(texts, parser);
  expect(rows.map((row) => row?.byteLength)).toEqual([12288, 12288]);
  expect(readFenceSpans({ rows, id: 1, ms: 0 }, 1, texts)?.result).toEqual({
    blocks: 2,
    units: 4096,
    spans: 4096,
    failures: 0,
  });
  const mixed = ["42", "oops", "   ", "++"];
  const partial = encodeFenceSpans(mixed, {
    parse(text) {
      if (text === "oops") throw new Error("test");
      return parser.parse(text);
    },
  });
  expect(partial[1]).toBeNull();
  expect(partial[2]?.byteLength).toBe(0);
  expect(
    readFenceSpans({ rows: partial, id: 1, ms: 0 }, 1, mixed)?.result
  ).toEqual({
    blocks: 3,
    units: 7,
    spans: 2,
    failures: 1,
  });
});

test("reject a malformed second block without publishing the first", () => {
  const first = new Uint16Array([0, 1, 0]);
  const texts = ["1", "a🙂b"];
  const read = (row: unknown) =>
    readFenceSpans({ id: 3, rows: [first, row], ms: 0 }, 3, texts);
  expect(read(new Uint16Array([0, 1, 0, 1, 3, 1, 3, 4, 0]))?.result.spans).toBe(
    4
  );
  for (const invalid of [
    undefined,
    {},
    [0, 1, 0],
    new Int16Array([0, 1, 0]),
    new Uint16Array(100).subarray(0, 3),
    new Uint16Array([0, 1, 0, 0]).subarray(0, 3),
    new Uint16Array(new SharedArrayBuffer(6)),
    new Uint16Array(15),
    ...[
      [0, 1],
      [0, 5, 0],
      [1, 1, 0],
      [3, 1, 0],
      [0, 1, FENCE_STYLES.length],
      [0, 2, 0],
      [2, 4, 0],
      [0, 3, 0, 1, 4, 1],
      [3, 4, 0, 0, 1, 1],
    ].map((values) => new Uint16Array(values)),
  ])
    expect(read(invalid)).toBeUndefined();
});

test("worker keeps per-block dialects across identical texts, reordering and reuse", async () => {
  const worker = new Worker(
    new URL("./fence-parser.worker.ts", import.meta.url)
  );
  const grammars = {
    javascript: parser,
    typescript: parser.configure({ dialect: "ts" }),
    jsx: parser.configure({ dialect: "jsx" }),
    tsx: parser.configure({ dialect: "ts jsx" }),
  };
  const text =
    '/* 中文🙂 */\r\nconst el = <><Card title="名称" id={42}>中文🙂</Card></>;\ntype Id = string;';
  const texts = [text, text, text, text];
  const languages = ["javascript", "typescript", "jsx", "tsx"] as const;
  try {
    for (const id of [1, 2]) {
      const order = id === 1 ? languages : [...languages].reverse();
      const data = await new Promise<unknown>((resolve, reject) => {
        worker.onerror = reject;
        worker.onmessage = (e) => resolve(e.data);
        worker.postMessage({ id, texts, languages: order });
      });
      const rows = readFenceSpans(data, id, texts)!.rows;
      expect(new Set(rows.map((row) => row?.join(","))).size).toBe(4);
      for (const [i, row] of rows.entries()) {
        const expected: number[] = [];
        const grammar = grammars[order[i]];
        highlightTree(
          grammar.parse(text),
          classHighlighter,
          (from, to, style) => {
            const index = FENCE_STYLES.findIndex((v) => v === style);
            expect(index).toBeGreaterThanOrEqual(0);
            expected.push(from, to, index);
          }
        );
        expect(row).toEqual(new Uint16Array(expected));
      }
    }
  } finally {
    worker.terminate();
  }
});
