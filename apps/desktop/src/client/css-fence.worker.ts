import { parser } from "@lezer/css";

import { serveFences } from "./fence-worker";

serveFences("css", () => parser);
