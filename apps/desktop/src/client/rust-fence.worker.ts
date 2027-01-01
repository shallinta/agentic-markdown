import { serveFences } from "./fence-worker";
import { rustGrammar } from "./rust-grammar";

serveFences("rust", () => rustGrammar);
