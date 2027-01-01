import { parser } from "@lezer/json";

import { serveFences } from "./fence-worker";

serveFences("json", () => parser);
