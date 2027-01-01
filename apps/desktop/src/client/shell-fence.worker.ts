import { serveFences } from "./fence-worker";
import { shellGrammar } from "./shell-grammar";

serveFences("shell", () => shellGrammar);
