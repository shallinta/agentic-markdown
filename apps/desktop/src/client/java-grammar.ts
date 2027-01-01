import { parser } from "@lezer/java";

import type { Grammar } from "./fence-measurement";

// Lezer ends Java line comments only at LF. Normalize the parsing copy
// and let the shared encoder map spans back to the original text.
export const javaGrammar: Grammar = {
  needsLF: true,
  parse: (input) => parser.parse(input),
};
