/** Ownership is granted only by the controlled React component, never Markdown. */
const roots = new WeakSet<Element>();
export const isOwnedReadingCode = (element: Element) => roots.has(element);

// The canonical node identifies this exact fence, even when a quote contains
// identical snippets in different languages. Never infer this from DOM order.
const quotedBodies = new WeakMap<object, HTMLPreElement>();
export const quotedReadingBody = (node: object) => quotedBodies.get(node);

export function retainQuotedBody(node: object, pre: HTMLPreElement) {
  quotedBodies.set(node, pre);
  return () => {
    if (quotedBodies.get(node) === pre) quotedBodies.delete(node);
  };
}

// WebKit doesn't break a programmatically created Text at a lone CR.
// Keep every UTF-16 offset stable and preserve the original for copy.
const originals = new WeakMap<Text, { original: string; display: string }>();
export function displayFenceText(value: string) {
  return value.replace(/\r(?!\n)/g, "\n");
}

export function retainFenceText(text: Text, original: string, display: string) {
  if (display !== original && text.data === display)
    originals.set(text, { original, display });
  return () => {
    originals.delete(text);
  };
}

export function originalFenceText(text: Text) {
  const record = originals.get(text);
  if (!record) return;
  return text.data === record.display ? record.original : undefined;
}

export function retainReadingCode(element: Element | null) {
  if (element) roots.add(element);
  return () => {
    if (element) roots.delete(element);
  };
}
