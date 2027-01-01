import { parser } from "@lezer/html";

import { serveFences } from "./fence-worker";

serveFences("html", () => parser);
