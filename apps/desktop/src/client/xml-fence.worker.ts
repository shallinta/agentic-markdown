import { parser } from "@lezer/xml";

import { serveFences } from "./fence-worker";

serveFences("xml", () => parser);
