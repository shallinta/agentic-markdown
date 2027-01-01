import { expect, test } from "bun:test";

import { parseReadingMarkdown } from "./canonical-parser";
import { readerRowStarts, visibleReaderRows } from "./reader-fence-numbers";
import { readingFenceLines } from "./reading-fence-lines";

test("degenerate glyph rectangles never create a full block of labels", () => {
  const value = "x\n".repeat(99999) + "y";
  const starts = readerRowStarts(value, 100000)!;
  for (const scale of [0, NaN, 0.00001]) {
    let probes = 0;
    const rows = visibleReaderRows(starts, value, 3000000, 30, 0, 90, (at) => {
      probes++;
      return at * scale;
    });
    expect(rows).toEqual([]);
    expect(probes).toBeLessThan(26);
  }
});

function layout(source: string) {
  const code = parseReadingMarkdown(source).children[0];
  if (code.type !== "code") throw Error("expected code");
  return {
    value: code.value,
    starts: readerRowStarts(code.value, readingFenceLines(code, source)),
  };
}

test("empty, blank, trailing, unclosed and ambiguous source rows", () => {
  for (const eol of ["\n", "\r\n", "\r"]) {
    const fence = (rows: string[]) => layout(["~~~", ...rows, "~~~"].join(eol));
    expect(fence([]).starts).toBeUndefined();
    expect(fence([""]).starts).toEqual(new Int32Array([0]));
    const { value, starts } = fence(["", "📄", "", ""]);
    const measure = (at: number) => {
      expect(at).toBe(eol.length);
      return 20;
    };
    expect(visibleReaderRows(starts!, value, 80, 20, 0, 80, measure)).toEqual(
      [10, 30, 50, 70].map((center, i) => ({ number: i + 1, center }))
    );
    expect(layout(["~~~", "一", "二"].join(eol)).starts).toEqual(
      new Int32Array([0, 1 + eol.length])
    );
  }
  expect(layout("  ~~~\r  a\r  \n  b\n~~~").starts).toBeUndefined();
  expect(readerRowStarts("a\nb", 1)).toBeUndefined();
});

test("wraps are not numbered, viewport clipping uses the first visual row", () => {
  const { value, starts } = layout("~~~\na\n\nb\nc\n~~~");
  const glyph = (at: number) => {
    if (at === 0) return 0;
    if (at === 3) return 80;
    if (at === 5) return 100;
    throw Error("unexpected probe");
  };
  expect(visibleReaderRows(starts!, value, 120, 20, 0, 120, glyph)).toEqual([
    { number: 1, center: 10 },
    { number: 2, center: 70 },
    { number: 3, center: 90 },
    { number: 4, center: 110 },
  ]);
  expect(visibleReaderRows(starts!, value, 120, 20, 21, 60, glyph)).toEqual([]);
  expect(visibleReaderRows(starts!, value, 120, 20, 69, 100, glyph)).toEqual([
    { number: 2, center: 70 },
    { number: 3, center: 90 },
  ]);
});

test("deep scroll probes visible rows plus a binary search even with a large blank run", () => {
  for (const prefix of ["a\n", "\n"]) {
    const value = prefix.repeat(99999) + "b";
    const starts = readerRowStarts(value, 100000)!;
    let probes = 0;
    const rows = visibleReaderRows(
      starts,
      value,
      2000000,
      20,
      1999900,
      2000000,
      (at) => {
        probes++;
        return (at / prefix.length) * 20;
      }
    );
    expect(rows.map((r) => r.number)).toEqual([
      99996, 99997, 99998, 99999, 100000,
    ]);
    expect(probes).toBeLessThan(25);
  }
});
