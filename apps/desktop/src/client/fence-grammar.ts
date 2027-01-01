import { parser } from "@lezer/javascript";

import {
  FENCE_DIALECTS,
  isScriptDialect,
  type FenceLanguage,
} from "./fence-protocol";

// Worker-local. Keep this module out of both window entry points.
const parsers: Partial<Record<keyof typeof FENCE_DIALECTS, typeof parser>> = {
  javascript: parser,
};
export function fenceParser(language: FenceLanguage) {
  if (!isScriptDialect(language)) throw new Error("Wrong fence grammar");
  return (parsers[language] ??= parser.configure({
    dialect: FENCE_DIALECTS[language],
  }));
}
