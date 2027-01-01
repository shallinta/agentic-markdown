import { cGrammar, cppGrammar } from "./cpp-grammar";
import { serveFences } from "./fence-worker";

serveFences("cpp", (language) => (language === "c" ? cGrammar : cppGrammar));
