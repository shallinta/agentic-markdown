import {
  empty,
  validTexts,
  visitJavaScriptSpans,
  type Grammar,
} from "./fence-measurement";

// Only the local JavaScript grammar is supported. Never accept class names
// from a message, and never turn a missing style into an unsigned sentinel.
export const FENCE_STYLES = [
  "tok-number",
  "tok-keyword",
  "tok-variableName",
  "tok-variableName tok-definition",
  "tok-propertyName",
  "tok-propertyName tok-definition",
  "tok-string",
  "tok-string2",
  "tok-operator",
  "tok-punctuation",
  "tok-comment",
  "tok-atom",
  "tok-bool",
  "tok-labelName",
  "tok-className",
  "tok-typeName",
  "tok-meta",
] as const;
const ids = new Map<string, number>(FENCE_STYLES.map((name, i) => [name, i]));
export type FenceRows = (Uint16Array<ArrayBuffer> | null)[];

// One entry per submitted body, including failures.
export function encodeFenceSpans(texts: string[], parser: Grammar): FenceRows {
  if (!validTexts(texts)) throw new Error("Invalid fence texts");
  return texts.map((text) => {
    try {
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

function splitsPair(text: string, at: number) {
  return (
    (text.charCodeAt(at - 1) & 0xfc00) === 0xd800 &&
    (text.charCodeAt(at) & 0xfc00) === 0xdc00
  );
}

// Derive counts only from the checked payload. Do not publish a valid prefix
// of a malformed reply. An explicit null is a local parser failure.
export function readFenceSpans(value: unknown, id: number, texts: string[]) {
  if (
    !validTexts(texts) ||
    !value ||
    typeof value !== "object" ||
    Object.keys(value).length !== 3
  )
    return;
  const r = value as { id: number; ms: number; rows: FenceRows };
  if (
    r.id !== id ||
    !Number.isFinite(r.ms) ||
    r.ms < 0 ||
    !Array.isArray(r.rows) ||
    r.rows.length !== texts.length ||
    Object.keys(r.rows).length !== texts.length
  )
    return;
  const result = empty();
  for (let i = 0; i < texts.length; i++) {
    const row = r.rows[i];
    const text = texts[i];
    if (row === null) {
      result.failures++;
      continue;
    }
    if (
      !(row instanceof Uint16Array) ||
      !(row.buffer instanceof ArrayBuffer) ||
      row.byteLength !== row.buffer.byteLength ||
      row.length > text.length * 3 ||
      row.length % 3 !== 0
    )
      return;
    let end = 0;
    for (let j = 0; j < row.length; j += 3) {
      const from = row[j],
        to = row[j + 1];
      if (
        from < end ||
        from >= to ||
        to > text.length ||
        row[j + 2] >= FENCE_STYLES.length ||
        splitsPair(text, from) ||
        splitsPair(text, to)
      )
        return;
      end = to;
    }
    result.blocks++;
    result.units += text.length;
    result.spans += row.length / 3;
  }
  return { result, rows: r.rows, ms: r.ms };
}
