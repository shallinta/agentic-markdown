import { fenceParser } from "./fence-grammar";
import { serveFences } from "./fence-worker";

serveFences("javascript", fenceParser);
