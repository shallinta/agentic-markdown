import { parser } from "@lezer/cpp";
import { styleTags, tags } from "@lezer/highlight";

import type { Grammar } from "./fence-measurement";

// C++ line comments end at LF in Lezer. Keep the reader's original
// offsets by normalizing only the copy passed to the parser.
export const cppGrammar: Grammar = {
  needsLF: true,
  parse: (input) => parser.parse(input),
};

// These C++ keywords can be ordinary C identifiers. Keep the original
// parser untouched: one worker request can contain both languages.
let cParser: typeof parser | undefined;
const cKeywords = new Set([
  "_Alignas",
  "_Alignof",
  "_Atomic",
  "_Generic",
  "_Noreturn",
  "_Static_assert",
  "_Thread_local",
]);

export const cGrammar: Grammar = {
  needsLF: true,
  parse(input) {
    cParser ??= parser.configure({
      props: [
        styleTags({
          "class template new delete namespace friend typename virtual explicit using this operator try throw catch noexcept requires co_await co_return co_yield decltype consteval constinit mutable export import module concept Access VirtualSpecifier":
            tags.variableName,
        }),
      ],
    });
    return cParser.parse(input);
  },
  tokenStyle(source, from, to, style) {
    if (
      source[from] !== "_" ||
      (style !== "tok-variableName" &&
        style !== "tok-typeName" &&
        style !== "tok-variableName tok-definition")
    )
      return style;
    const token = source.slice(from, to).trimEnd();
    if (cKeywords.has(token)) return "tok-keyword";
    if (token === "_Bool" || token === "_Complex" || token === "_Imaginary")
      return "tok-typeName";
    return style;
  },
};
