import { serveFences } from "./fence-worker";
import { javaGrammar } from "./java-grammar";

serveFences("java", () => javaGrammar);
