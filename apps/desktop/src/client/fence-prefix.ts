// Keep the same worst-case source scan as a 9-digit indented list fence.
export const maxPrefix = 20;

// Read exactly the enclosing depth. A further ">" is part of the code.
// Between marks allow one optional separator plus three indent spaces.
export function quoteEnd(
  prefix: string,
  depth: number,
  listWidth: number,
  check?: (offset: number) => boolean
) {
  let at = listWidth;
  for (let level = 0; level < depth; level++) {
    const limit = at + (level ? 4 : 3);
    while (at < limit && prefix[at] === " ") at++;
    if (prefix[at] !== ">" || (check && !check(at))) return;
    at++;
  }
  return at;
}
