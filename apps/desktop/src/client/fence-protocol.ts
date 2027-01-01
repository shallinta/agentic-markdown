// Shared wire format. Keep this module free of parser dependencies.
export const FENCE_LIMIT = {
  blocks: 4,
  short: 2048,
  single: 4096,
  total: 4096,
};
export const empty = () => ({ blocks: 0, units: 0, spans: 0, failures: 0 });
export type Measurement = ReturnType<typeof empty>;
export const FENCE_DIALECTS = {
  javascript: "",
  typescript: "ts",
  jsx: "jsx",
  tsx: "ts jsx",
} as const;
const nonScriptLanguages = [
  "json",
  "python",
  "css",
  "html",
  "xml",
  "yaml",
  "shell",
  "go",
  "java",
  "rust",
  "cpp",
  "c",
] as const;
export type FenceLanguage =
  keyof typeof FENCE_DIALECTS | (typeof nonScriptLanguages)[number];
export function isScriptDialect(
  language: string
): language is keyof typeof FENCE_DIALECTS {
  return Object.prototype.hasOwnProperty.call(FENCE_DIALECTS, language);
}
export function fenceModule(language: FenceLanguage) {
  if (language === "c") return "cpp";
  return isScriptDialect(language) ? "javascript" : language;
}
export type FenceModule = ReturnType<typeof fenceModule>;
export interface FenceRequest {
  id: number;
  texts: string[];
  languages: FenceLanguage[];
}

export function validFenceLanguages(
  value: unknown,
  count: number
): value is FenceLanguage[] {
  if (!Array.isArray(value) || value.length !== count) return false;
  for (const language of value)
    if (
      typeof language !== "string" ||
      (!isScriptDialect(language) &&
        !nonScriptLanguages.some((id) => id === language))
    )
      return false;
  return true;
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

// All grammars use this fixed palette. Never accept class names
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
  "tok-literal",
  "tok-namespace",
  "tok-typeName tok-invalid",
] as const;
export type FenceRows = (Uint16Array<ArrayBuffer> | null)[];

function splitsPair(text: string, at: number) {
  return (
    (text.charCodeAt(at - 1) & 0xfc00) === 0xd800 &&
    (text.charCodeAt(at) & 0xfc00) === 0xdc00
  );
}

// Check parser output before packing and again at the message boundary.
export function validFenceRange(
  text: string,
  from: number,
  to: number,
  end: number
) {
  return (
    Number.isInteger(from) &&
    Number.isInteger(to) &&
    from >= end &&
    from < to &&
    to <= text.length &&
    !splitsPair(text, from) &&
    !splitsPair(text, to)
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
        row[j + 2] >= FENCE_STYLES.length ||
        !validFenceRange(text, from, to, end)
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
