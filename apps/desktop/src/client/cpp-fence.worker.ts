import { cppGrammar } from "./cpp-grammar";
import { serveFences } from "./fence-worker";

serveFences("cpp", () => cppGrammar);
