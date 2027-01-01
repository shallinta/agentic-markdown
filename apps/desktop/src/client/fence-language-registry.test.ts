import { expect, test } from "bun:test";

import {
  createFenceLanguageRegistry,
  fenceLanguageId,
  FENCE_INFO_PREFIX,
} from "./fence-language-registry";
import type { FenceEngine } from "./fence-language-registry";

test("only exact raw alias tokens select a built-in language, with bounded lookahead", () => {
  expect(FENCE_INFO_PREFIX).toBe("javascript".length + 1);
  for (const info of [
    "Js",
    "jAVAScript",
    "javascript\t中文",
    "JS " + "x".repeat(100_000),
  ])
    expect(fenceLanguageId(info)).toBe("javascript");
  for (const info of ["Ts", "TYPESCRIPT", "ts 标题", "TypeScript\t中文"])
    expect(fenceLanguageId(info)).toBe("typescript");
  for (const info of ["Py", "PYTHON", "py 标题", "Python\t中文"])
    expect(fenceLanguageId(info)).toBe("python");
  for (const info of ["css", "CsS", "CSS 示例", "css\t中文"])
    expect(fenceLanguageId(info)).toBe("css");
  for (const info of ["html", "HTM", "HtML 示例", "htm\t中文"])
    expect(fenceLanguageId(info)).toBe("html");
  for (const info of ["xml", "XML", "XmL 示例", "xml\t中文"])
    expect(fenceLanguageId(info)).toBe("xml");
  for (const info of ["yaml", "YML", "YaML 示例", "yml\t中文"])
    expect(fenceLanguageId(info)).toBe("yaml");
  expect(fenceLanguageId("TsX 中文")).toBe("tsx");
  expect(fenceLanguageId("jSX\texample")).toBe("jsx");
  for (const info of ["sh", "Sh 示例", "SHELL", "Bash\t中文"])
    expect(fenceLanguageId(info)).toBe("shell");
  for (const info of ["go", "GO 示例", "GoLang", "golang\t中文"])
    expect(fenceLanguageId(info)).toBe("go");
  for (const info of ["java", "JAVA 示例", "JaVa\t中文"])
    expect(fenceLanguageId(info)).toBe("java");
  for (const info of ["rust", "RUST 示例", "Rs\t中文", "rs"])
    expect(fenceLanguageId(info)).toBe("rust");
  for (const info of ["cpp", "C++", "c++ 示例", "CpP\t中文"])
    expect(fenceLanguageId(info)).toBe("cpp");
  for (const info of ["c", "C", "c 示例", "C\t中文"])
    expect(fenceLanguageId(info)).toBe("c");
  for (const info of [
    "c11",
    "c#",
    "C/path",
    "&#99;",
    "c\u00a0title",
    "c++17",
    "cpp/path",
    "c&#43;&#43;",
    "c++\u00a0title",
    "cppx",
    "rust,no_run",
    "rsx",
    "rust/path",
    "r&#115;",
    "rs\u00a0title",
    "java17",
    "java/path",
    "jav&#97;",
    "java\u00a0title",
    "go.mod",
    "gopher",
    "golang/path",
    "g&#111;",
    "go\u00a0title",
    "shell-session",
    "bashx",
    "sh/path",
    "s&#104;",
    "sh\u00a0title",
    "zsh",
    "yamlx",
    "yml/path",
    "text/yaml",
    "y&#109;l",
    "yaml\u00a0title",
    "xmlx",
    "xml/path",
    "application/xml",
    "x&#109;l",
    "xml\u00a0title",
    "xhtml",
    "html5",
    "html/path",
    "text/html",
    "h&#116;ml",
    "scss",
    "cssx",
    "css/module",
    "c&#115;s",
    "python3",
    "py/path",
    "p&#121;",
    "tsxx",
    "jsx/",
    "ts&#120;",
    "typescriptX",
    "ts/path",
    "t&#115;",
    "ts\u00a0title",
    "",
    " js",
    "js\u00a0title",
    "js\u200b",
    "javascript!" + "x".repeat(100_000),
    "JavaScriptX",
    "js/path",
    "__proto__",
    "constructor",
    "toString",
    "text/js",
    "https://example.org/js",
    "js\nhtml",
    "ｊｓ",
  ])
    expect(fenceLanguageId(info)).toBeUndefined();
});

test("direct registry loads the real grammar lazily and keeps separate window counters", async () => {
  const ready: string[] = [];
  const one = createFenceLanguageRegistry("direct", (id) => ready.push(id));
  const two = createFenceLanguageRegistry("direct", (id) => ready.push(id));
  expect(one.engine("javascript")).toBeUndefined();
  const id = fenceLanguageId("JS");
  const alternate = fenceLanguageId("JavaScript title");
  if (id !== "javascript" || alternate !== id) throw new Error("unknown alias");
  const first = one.acquire(id);
  const second = one.acquire(alternate);
  expect(first).toBe(second);
  expect(one.read("javascript")).toEqual({
    loads: 1,
    hits: 1,
    status: "加载中",
  });
  await second;
  const parser = one.engine("javascript");
  if (!parser || typeof parser === "function")
    throw new Error("missing direct parser");
  expect(parser.parse("const x = 42").topNode.firstChild?.name).toBe(
    "VariableDeclaration"
  );
  await one.acquire("javascript");
  expect(one.engine("javascript")).toBe(parser);
  expect(one.read("javascript")).toEqual({ loads: 1, hits: 2, status: "可用" });
  expect(two.read("javascript")).toEqual({ loads: 0, hits: 0, status: "空闲" });
  expect(two.engine("javascript")).toBeUndefined();
  expect(ready).toEqual(["javascript"]);
});

test("concurrent import failures stay local and a fresh request retries without constructing a worker", async () => {
  let attempts = 0,
    constructed = 0,
    ready = 0;
  const factory = () => {
    constructed++;
    throw new Error("unused");
  };
  const pending = Promise.withResolvers<FenceEngine>();
  const registry = createFenceLanguageRegistry(
    () => {
      attempts++;
      if (attempts === 1) throw new Error("synchronous");
      if (attempts === 2) return pending.promise;
      return Promise.resolve(factory);
    },
    () => ready++
  );
  await registry.acquire("javascript");
  expect(registry.read("javascript").status).toBe("失败");
  const a = registry.acquire("javascript");
  const b = registry.acquire("javascript");
  pending.reject(new Error("async"));
  await Promise.all([a, b]);
  expect(registry.read("javascript")).toEqual({
    loads: 2,
    hits: 1,
    status: "失败",
  });
  expect(ready).toBe(0);
  expect(registry.engine("javascript")).toBeUndefined();
  await registry.acquire("javascript");
  expect(registry.engine("javascript")).toBe(factory);
  expect(constructed).toBe(0);
  expect(ready).toBe(1);
  expect(attempts).toBe(3);
});
