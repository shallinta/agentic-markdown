import { parser } from "@lezer/yaml";

import { serveFences } from "./fence-worker";

// A leading indented comment can put the following Document start before
// the buffer base. Keep full node positions for these bounded snippets.
const yaml = parser.configure({ bufferLength: 0 });
serveFences("yaml", () => yaml);
