import { EDITING_CANONICAL_PROFILE } from "../shared/markdown-profile";

import { parseReadingMarkdown } from "./canonical-parser";
import { isCanonicalRequest } from "./current-canonical-protocol";
import { parseEditingCodeCopy } from "./editing-code-tree";

self.addEventListener("message", (event: MessageEvent<unknown>) => {
  const request = event.data;
  try {
    if (!isCanonicalRequest(request))
      throw Error("Invalid current canonical request");
    const start = performance.now();
    const tree =
      request.config === EDITING_CANONICAL_PROFILE
        ? parseEditingCodeCopy(request.text)
        : parseReadingMarkdown(request.text);
    self.postMessage({
      ok: true,
      result: {
        requestId: request.requestId,
        documentId: request.documentId,
        revision: request.revision,
        config: request.config,
        tree,
        milliseconds: performance.now() - start,
      },
    });
  } catch {
    self.postMessage({ ok: false });
  }
});
