import { parser } from "@fig/lezer-bash";
import { styleTags, tags } from "@lezer/highlight";

import type { Grammar } from "./fence-measurement";

// The default command tag has no class in our palette. Target only command
// literals, so plain arguments keep their original color.
const bash = parser.configure({
  props: [
    styleTags({
      "CommandName/Literal VariableName EnvironmentVariable Functionname FigVariable":
        tags.definition(tags.variableName),
    }),
  ],
});

export const shellGrammar: Grammar = {
  // A trailing CR otherwise becomes part of command names and keywords.
  needsLF: true,
  parse: (input) => bash.parse(input),
};
