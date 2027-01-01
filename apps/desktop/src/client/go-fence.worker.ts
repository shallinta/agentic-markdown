import { serveFences } from "./fence-worker";
import { goGrammar } from "./go-grammar";

serveFences("go", () => goGrammar);
