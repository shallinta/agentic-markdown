import { parser } from "@lezer/python";

import { serveFences } from "./fence-worker";

serveFences("python", () => parser);
