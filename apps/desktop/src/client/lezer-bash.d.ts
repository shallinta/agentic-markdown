// 1.2.5 ships dist/index.d.ts but omits it from the package exports map.
declare module "@fig/lezer-bash" {
  export const parser: import("@lezer/lr").LRParser;
}
