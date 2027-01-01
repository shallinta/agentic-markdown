import { styleTags, tags } from "@lezer/highlight";
import { parser } from "@lezer/rust";

import type { Grammar } from "./fence-measurement";

// Keep Rust-specific tags inside the shared palette. Attributes own their
// entire span so nested tokens don't add inherited classes to the wire format.
const rust = parser.configure({
  props: [
    styleTags({
      "Attribute! InnerAttribute!": tags.meta,
      Lifetime: tags.labelName,
      "MacroInvocation/Identifier MacroInvocation/ScopedIdentifier/Identifier MacroInvocation/TypeIdentifier MacroInvocation/ScopedIdentifier/TypeIdentifier":
        tags.meta,
      '"!"': tags.meta,
      "LogicOp!": tags.logicOperator,
      "EmptyType!": tags.typeName,
    }),
  ],
});

export const rustGrammar: Grammar = {
  // The tokenizer ends line comments only at LF.
  needsLF: true,
  parse: (input) => rust.parse(input),
};
