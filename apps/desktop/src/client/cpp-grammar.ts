import { parser } from "@lezer/cpp";

import type { Grammar } from "./fence-measurement";

// C++ line comments end at LF in Lezer. Keep the reader's original
// offsets by normalizing only the copy passed to the parser.
export const cppGrammar: Grammar = {
  needsLF: true,
  parse: (input) => parser.parse(input),
};
