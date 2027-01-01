import { parser } from "@lezer/go";

import type { Grammar } from "./fence-measurement";

// The Go tokenizer only ends // comments at LF. The shared encoder maps
// spans back to the reader's original CR and CRLF coordinates.
export const goGrammar: Grammar = {
  needsLF: true,
  parse: (input) => parser.parse(input),
};
