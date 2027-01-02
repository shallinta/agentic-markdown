import { expect, test } from "bun:test";

import { parser as css } from "@lezer/css";
import { parser as html } from "@lezer/html";
import { parser as json } from "@lezer/json";
import { parser as python } from "@lezer/python";
import { parser as xml } from "@lezer/xml";
import { parser as yaml } from "@lezer/yaml";

import { parseReadingMarkdown } from "./canonical-parser";
import { cGrammar, cppGrammar } from "./cpp-grammar";
import { fenceParser } from "./fence-grammar";
import { fenceTokens } from "./fence-presentation";
import { FENCE_LIMIT } from "./fence-protocol";
import { encodeFenceSpans } from "./fence-spans";
import type { FenceWorker } from "./fence-worker-client";
import { goGrammar } from "./go-grammar";
import { javaGrammar } from "./java-grammar";
import { bindReaderFences, readerFenceText } from "./reader-fences";
import { retainNestedBody, retainReadingCode } from "./reading-code-ownership";
import { createReadingHeadingFolds } from "./reading-heading-folds";
import { createReadingSearchRegistry } from "./reading-search-registry";
import { rustGrammar } from "./rust-grammar";
import { shellGrammar } from "./shell-grammar";

test("reader fence colors require no static parser and load the local worker on demand", async () => {
  // Bundle local imports, leaving packages visible even if they are transitive.
  const build = await Bun.build({
    entrypoints: [import.meta.dir + "/reader-fences.ts"],
    target: "browser",
    packages: "external",
    external: ["*?worker&inline"],
  });
  expect(build.success).toBe(true);
  const imports = new Bun.Transpiler({ loader: "js" }).scanImports(
    await build.outputs[0].text()
  );
  expect(imports.map((i) => i.path).sort()).toEqual([
    "./cpp-fence.worker?worker&inline",
    "./css-fence.worker?worker&inline",
    "./fence-parser.worker?worker&inline",
    "./go-fence.worker?worker&inline",
    "./html-fence.worker?worker&inline",
    "./java-fence.worker?worker&inline",
    "./json-fence.worker?worker&inline",
    "./python-fence.worker?worker&inline",
    "./rust-fence.worker?worker&inline",
    "./shell-fence.worker?worker&inline",
    "./xml-fence.worker?worker&inline",
    "./yaml-fence.worker?worker&inline",
  ]);
  expect(imports.every((i) => i.kind === "dynamic-import")).toBe(true);
});

const fence = (value: string) => "~~~js\n" + value + "\n~~~";
test("canonical root fences preserve BOM, emoji, line endings and require exact raw aliases and closure", () => {
  for (const eol of ["\n", "\r\n", "\r"]) {
    const value = "const n = 1; // 中文🙂" + eol + "42";
    const source =
      "\uFEFF~~~~  JaVaScRiPt\t说明" + eol + value + eol + "  ~~~~~ ";
    expect(
      readerFenceText(parseReadingMarkdown(source).children[0], source)
    ).toEqual({ value, language: "javascript" });
  }
  for (const source of [
    "~~~x&#109;l\n1\n~~~",
    "~~~&#99;\n1\n~~~",
    "~~~c&#43;&#43;\n1\n~~~",
    "~~~c\\+\\+\n1\n~~~",
    "~~~t&#115;\n1\n~~~",
    "~~~tsx!\n1\n~~~",
    "~~~j&#115;\n1\n~~~",
    "~~~javascriptX\n1\n~~~",
    "~~~js\n1",
    "~~~~js\n1\n~~~",
    "    ~~~js\n    1\n    ~~~",
    "   ~~~j&#115;\n   1\n   ~~~",
    "  ~~~js\n  1",
    " ~~~~js\n 1\n ~~~",
    "  ~~~js\n  1\n    ~~~",
    "  ~~~js\n  1\n  ~~~extra",
    " ~~~js\n 1\n " + "\x60".repeat(3),
    " ~~~js\n 1\n\t~~~",
    "> ~~~js\n> 1\n> ~~~",
    fence("1".repeat(4097)),
    fence(""),
  ]) {
    expect(
      readerFenceText(parseReadingMarkdown(source).children[0], source)
    ).toBeUndefined();
  }
});

function readBody(source: string) {
  return readerFenceText(parseReadingMarkdown(source).children[0], source);
}

test("indented fences use displayed offsets and preserve real CRLF and partial tabs", () => {
  for (const indent of [" ", "  ", "   "]) {
    for (const eol of ["\n", "\r", "\r\n"]) {
      for (const mark of ["~~~", "\x60".repeat(4)]) {
        const source = [
          "\uFEFF" + indent + mark + " HtML\t标题",
          "\t<p>中文🙂</p>",
          indent + "\t<!-- 保留制表符 -->",
          "a",
          "   " + mark + mark + "\t",
        ].join(eol);
        expect(readBody(source)).toEqual({
          language: "html",
          value: [
            " ".repeat(4 - indent.length) + "<p>中文🙂</p>",
            "\t<!-- 保留制表符 -->",
            "a",
          ].join(eol),
        });
      }
    }
  }
  expect(readBody(" ~~~js\n1\n~~~")?.value).toBe("1");
  expect(readBody("  ~~~js\r  \n  1\r  \n  2\r  \n~~~")?.value).toBe(
    "\n1\n\n2\r"
  );
});

test("check original indented body and enforce the length limit after blank line repair", () => {
  const source = "  ~~~js\n  123\n~~~";
  const node = parseReadingMarkdown(source).children[0];
  expect(readerFenceText(node, source.replace("123", "124"))).toBeUndefined();
  expect(readerFenceText(node, source.replace("  ~", "> ~"))).toBeUndefined();
  expect(readerFenceText(node, source.replace("  ~", "\t ~"))).toBeUndefined();
  const sample = (size: number) =>
    "  ~~~js\r  \n  " + "1".repeat(size) + "\n~~~";
  expect(readBody(sample(FENCE_LIMIT.single - 1))?.value.length).toBe(
    FENCE_LIMIT.single
  );
  expect(readBody(sample(FENCE_LIMIT.single))).toBeUndefined();
});

function harness(
  values: string[],
  failFirst = false,
  labels: string[] = [],
  source = values
    .map((v, i) => fence(v).replace("~~~js", "~~~" + (labels[i] ?? "js")))
    .join("\n\n"),
  withoutFolds = false
) {
  const tree = parseReadingMarkdown(source);
  const registry = createReadingSearchRegistry();
  const folds = createReadingHeadingFolds(
    { blocks: [], sections: [] },
    registry
  );
  const rangeOrder = new WeakMap<object, number>();
  const highlights = new Map<
    string,
    { priority: number; ranges: { value: string }[] }
  >();
  const badRanges = new Set<string>(),
    badMarks = new Set<string>();
  const rangeTries: string[] = [],
    markTries: string[] = [];
  let intersect!: (
    events: { target: object; isIntersecting: boolean }[]
  ) => void;
  let toggle!: () => void;
  let loads = 0,
    terminated = 0,
    disconnected = false,
    current = true;
  const pending: (() => void)[] = [];
  const requests: string[][] = [];
  let created = 0;
  let failRange = false;
  const broken = new Set<string>();
  const targets: object[] = [];
  const win = {
    CSS: { highlights },
    Highlight: class {
      ranges: unknown[];
      constructor(...ranges: { value: string }[]) {
        markTries.push(ranges[0].value);
        if (badMarks.has(ranges[0].value))
          throw Error("cannot create highlight");
        this.ranges = ranges;
      }
    },
    IntersectionObserver: class {
      constructor(callback: typeof intersect) {
        intersect = callback;
      }
      observe(target: object) {
        targets.push(target);
      }
      disconnect() {
        disconnected = true;
      }
    },
    addEventListener() {
      return;
    },
    removeEventListener() {
      return;
    },
  };
  const doc = {
    defaultView: win,
    createRange() {
      if (failRange) {
        failRange = false;
        throw Error("range unavailable");
      }
      created++;
      let start = 0;
      return {
        value: "",
        setStart(_: Text, at: number) {
          start = at;
        },
        setEnd(text: Text, at: number) {
          this.value = text.data.slice(start, at);
          rangeTries.push(this.value);
          if (badRanges.has(this.value)) throw Error("bad range");
          rangeOrder.set(
            this,
            samples.findIndex((s) => s.text === text)
          );
        },
      };
    },
  };
  const article = { ownerDocument: doc, children: [] as object[] };
  const entries: { node: object; path: string[]; root: number }[] = [];
  function inside(
    node: (typeof tree.children)[number],
    path: string[],
    root: number
  ) {
    if (node.type === "code") entries.push({ node, path, root });
    else if ("children" in node) {
      const tag =
        node.type === "list"
          ? node.ordered
            ? "ol"
            : "ul"
          : node.type === "listItem"
            ? "li"
            : node.type;
      for (const child of node.children) inside(child, [...path, tag], root);
    }
  }
  const blocks = tree.children.map((node, id) => {
    inside(node, [], id);
    const block = { parentElement: article, hidden: false };
    article.children.push(block);
    registry.mount(block as unknown as HTMLElement, { kind: "block", id });
    return block;
  });
  const samples = values.map((data, id) => {
    const text = { nodeType: 3, data };
    const entry = entries[id];
    const block = blocks[entry.root];
    const owner = { parentElement: block as object };
    for (const localName of entry.path)
      owner.parentElement = {
        localName,
        parentElement: owner.parentElement,
      };
    const pre = {
      hidden: false,
      parentElement: owner,
      firstElementChild: {
        localName: "code",
        childNodes: [text],
        firstChild: text,
      },
    };
    if (!entry.path.length)
      Object.assign(block, { firstElementChild: { querySelector: () => pre } });
    const unmount = retainReadingCode(owner as unknown as Element);
    const release = entry.path.length
      ? retainNestedBody(entry.node, pre as unknown as HTMLPreElement)
      : folds.registerCodeBody(entry.root, pre as unknown as HTMLElement);
    return { pre, text, block, release, unmount };
  });
  const dispose = bindReaderFences(
    article as unknown as HTMLElement,
    source,
    tree,
    registry,
    withoutFolds
      ? undefined
      : {
          subscribe(listener) {
            toggle = listener;
            return () => undefined;
          },
        },
    () => current,
    () => {
      loads++;
      if (failFirst && loads === 1) return Promise.reject(new Error("missing"));
      return Promise.resolve(() => {
        const worker: FenceWorker = {
          onmessage: null,
          onerror: null,
          onmessageerror: null,
          terminate() {
            terminated++;
          },
          postMessage({ id, texts, languages }) {
            requests.push(texts);
            const send = worker.onmessage!;
            pending.push(() =>
              send(
                new MessageEvent("message", {
                  data: {
                    id,
                    ms: 1,
                    rows: encodeFenceSpans(texts, (i) => {
                      if (broken.has(texts[i])) throw new Error("parse");
                      if (languages[i] === "shell") return shellGrammar;
                      if (languages[i] === "go") return goGrammar;
                      if (languages[i] === "c") return cGrammar;
                      if (languages[i] === "cpp") return cppGrammar;
                      if (languages[i] === "java") return javaGrammar;
                      if (languages[i] === "rust") return rustGrammar;
                      if (languages[i] === "yaml")
                        return yaml.configure({ bufferLength: 0 });
                      if (languages[i] === "xml") return xml;
                      if (languages[i] === "html") return html;
                      if (languages[i] === "css") return css;
                      if (languages[i] === "python") return python;
                      return languages[i] === "json"
                        ? json
                        : fenceParser(languages[i]);
                    }),
                  },
                })
              )
            );
          },
        };
        return worker;
      });
    }
  )!;
  return {
    samples,
    rangeTries,
    markTries,
    badRanges,
    badMarks,
    ranges(name: string) {
      const key = "agentic-code-" + name;
      return [...highlights]
        .flatMap(([id, mark]) =>
          id === key || id.startsWith(key + "-") ? mark.ranges : []
        )
        .sort((a, b) => rangeOrder.get(a)! - rangeOrder.get(b)!);
    },
    broken,
    highlights,
    pending,
    requests,
    dispose,
    toggle,
    state: () => ({ loads, terminated, disconnected }),
    created: () => created,
    failNextRange() {
      failRange = true;
    },
    show(...indices: number[]) {
      intersect(
        targets.map((target, i) => ({
          target,
          isIntersecting: indices.includes(i),
        }))
      );
    },
    invalidate() {
      current = false;
    },
    see(isIntersecting = true) {
      intersect(
        targets.map((target) => ({ target, isIntersecting })).reverse()
      );
    },
  };
}

test("quote-only reader paints identical siblings by language, not arrival order", async () => {
  const source =
    "> ~~~js\n> const n = 42;\n> ~~~\n>\n>> ~~~python\n>> const n = 42;\n>> ~~~";
  const h = harness(
    ["const n = 42;", "const n = 42;"],
    false,
    [],
    source,
    true
  );
  h.see();
  await Promise.resolve();
  expect(h.requests).toHaveLength(2);
  while (h.pending.length) h.pending.pop()!();
  expect(h.ranges("value").map((r) => r.value)).toEqual(["42", "42"]);
  expect(h.ranges("keyword").map((r) => r.value)).toEqual(["const", "=", "="]);
  h.show(1);
  expect(h.ranges("keyword").map((r) => r.value)).toEqual(["="]);
  expect(h.ranges("value").map((r) => r.value)).toEqual(["42"]);
  h.dispose();
  expect(h.highlights.size).toBe(0);
});

test("list-only reader binds repeated text by language across items and levels", async () => {
  const line = "const n = 42;";
  const source = [
    "3. ~~~js",
    "   " + line,
    "   ~~~",
    "   ~~~python",
    "   " + line,
    "   ~~~",
    "4. - ~~~js",
    "     " + line,
    "     ~~~",
  ].join("\n");
  const h = harness([line, line, line], false, [], source, true);
  h.see();
  await Promise.resolve();
  expect(h.requests).toHaveLength(2);
  while (h.pending.length) h.pending.pop()!();
  expect(h.ranges("keyword").map((r) => r.value)).toEqual([
    "const",
    "=",
    "=",
    "const",
    "=",
  ]);
  h.show(1);
  expect(h.ranges("keyword").map((r) => r.value)).toEqual(["="]);
  h.dispose();
  expect(h.highlights.size).toBe(0);
});

test("list reader validates nested parents and ownership before painting", async () => {
  const source =
    "3. - ~~~js\r     // 中文🙂\r     \n       const n = 42;\n     ~~~";
  const body = "// 中文🙂\n\n  const n = 42;";
  for (const reason of ["valid", "hidden", "tag", "owner", "body", "text"]) {
    const h = harness([body], false, [], source);
    h.see();
    await Promise.resolve();
    expect(h.requests).toEqual([[body]]);
    const sample = h.samples[0];
    const item = sample.pre.parentElement.parentElement as HTMLElement;
    if (reason === "hidden") item.parentElement!.parentElement!.hidden = true;
    if (reason === "tag")
      Object.assign(item.parentElement!, { localName: "ol" });
    if (reason === "owner") sample.unmount();
    if (reason === "body") sample.release();
    if (reason === "text") sample.text.data = "99";
    h.pending.shift()!();
    if (reason === "valid") {
      expect(h.ranges("value").map((r) => r.value)).toEqual(["42"]);
      item.hidden = true;
      h.toggle();
    }
    expect(h.highlights.size).toBe(0);
    h.dispose();
  }
});

test("list reader admits quotes but skips entity aliases and missing closers", async () => {
  const source =
    "- ~~~j&#115;\n  11\n  ~~~\n- > ~~~js\n  > 22\n  > ~~~\n- ~~~js\n  33\n  ~~~\n- ~~~js\n  44";
  const h = harness(["11", "22", "33", "44"], false, [], source);
  h.see();
  await Promise.resolve();
  expect(h.requests).toEqual([["22", "33"]]);
  h.dispose();
});

test("list quotes share one viewport budget with root, list and quote fences", async () => {
  const source = [
    fence("11"),
    "- > ~~~js\n  > 22\n  > ~~~\n- ~~~js\n  33\n  ~~~",
    quotedJs(["44"]),
    fence("55"),
  ].join("\n\n");
  const h = harness(["11", "22", "33", "44", "55"], false, [], source);
  h.see();
  await Promise.resolve();
  expect(h.requests).toEqual([["11", "22", "33", "44"]]);
  h.pending.shift()!();
  h.samples[1].block.hidden = true;
  h.toggle();
  await Promise.resolve();
  expect(h.requests[1]).toEqual(["55"]);
  h.pending.shift()!();
  expect(h.ranges("value").map((r) => r.value)).toEqual(["11", "44", "55"]);
  h.dispose();
});

test("list quotes enforce combined prefix and body limits and raw language", async () => {
  const values = ["1".repeat(4097), "22", "33", "44"];
  const source = [
    "- > ~~~js\n  > " + values[0] + "\n  > ~~~",
    "- > ~~~j&#115;\n  > 22\n  > ~~~",
    ...[18, 17].map((n, i) => {
      const prefix = ">".repeat(n) + " ";
      return (
        "- " +
        prefix +
        "~~~js\n  " +
        prefix +
        values[i + 2] +
        "\n  " +
        prefix +
        "~~~"
      );
    }),
  ].join("\n");
  const h = harness(values, false, [], source);
  h.see();
  await Promise.resolve();
  expect(h.requests).toEqual([["44"]]);
  h.dispose();
});

test("nested list quote checks quote ancestry and repaired offsets", async () => {
  const source =
    "\uFEFF3. - >> ~~~js\r     >> // 甲🙂\r     >>\n     >>   const n = 42;\n     >> ~~~";
  for (const reason of ["valid", "hidden", "wrong"]) {
    const value = "// 甲🙂\n\n  const n = 42;";
    const h = harness([value], false, [], source);
    h.see();
    await Promise.resolve();
    expect(h.requests).toEqual([[value]]);
    const inner = h.samples[0].pre.parentElement.parentElement as HTMLElement;
    if (reason === "hidden") inner.parentElement!.hidden = true;
    if (reason === "wrong") Object.assign(inner, { localName: "li" });
    h.pending.shift()!();
    expect(h.ranges("value").map((r) => r.value)).toEqual(
      reason === "valid" ? ["42"] : []
    );
    h.dispose();
  }
});

function quotedJs(values: string[]) {
  return values.map((v) => "> ~~~js\n> " + v + "\n> ~~~").join("\n>\n");
}

for (const kind of ["quote", "list"])
  test(`the shared ${kind} keeps source order, per-fence retries, and heading visibility`, async () => {
    const values = ["11", "22", "33", "44", "55"];
    const source =
      kind === "quote"
        ? quotedJs(values)
        : values.map((v) => "- ~~~js\n  " + v + "\n  ~~~").join("\n");
    const h = harness(values, false, [], source);
    h.broken.add("22");
    h.see();
    await Promise.resolve();
    expect(h.requests[0]).toEqual(values.slice(0, 4));
    for (let i = 0; i < 6; i++) {
      while (h.pending.length) h.pending.shift()!();
      h.toggle();
    }
    expect(h.requests.filter((row) => row.includes("22"))).toHaveLength(3);
    h.show(1, 4);
    await Promise.resolve();
    expect(h.requests[h.requests.length - 1]).toEqual(["55"]);
    h.pending.shift()!();
    expect(h.ranges("value").map((r) => r.value)).toEqual(["55"]);
    h.samples[0].block.hidden = true;
    h.toggle();
    expect(h.highlights.size).toBe(0);
    h.dispose();
  });

test("a quoted block rejects stale ownership, wrong ancestry and replaced text", async () => {
  for (const reason of ["body", "owner", "parent", "text", "closed"]) {
    const h = harness(["42"], false, [], quotedJs(["42"]));
    h.see();
    await Promise.resolve();
    const sample = h.samples[0];
    if (reason === "body") sample.release();
    if (reason === "owner") sample.unmount();
    if (reason === "parent")
      sample.pre.parentElement.parentElement = sample.block;
    if (reason === "text") sample.text.data = "99";
    if (reason === "closed") h.invalidate();
    h.pending.shift()!();
    expect(h.highlights.size).toBe(0);
    h.dispose();
  }
});

test("quoted highlights include lists but skip entity aliases and missing closers", async () => {
  const source =
    "> ~~~j&#115;\n> 11\n> ~~~\n> - ~~~js\n>   22\n>   ~~~\n>\n> ~~~js\n> 33\n> ~~~\n> ~~~js\n> 44";
  const h = harness(["11", "22", "33", "44"], false, [], source);
  h.see();
  await Promise.resolve();
  expect(h.requests).toEqual([["22", "33"]]);
  h.dispose();
});

test("quoted lists respect the registered quote and list path on delivery", async () => {
  const source =
    ">> 3. - ~~~js\r> >      // 中文🙂\r>>\n>>        const n = 42;\n>>      ~~~";
  const body = "// 中文🙂\n\n  const n = 42;";
  for (const reason of ["valid", "hidden", "wrong", "released"]) {
    const h = harness([body], false, [], source, true);
    h.see();
    await Promise.resolve();
    expect(h.requests).toEqual([[body]]);
    const sample = h.samples[0];
    const li = sample.pre.parentElement.parentElement as HTMLElement;
    const quote =
      li.parentElement!.parentElement!.parentElement!.parentElement!;
    if (reason === "hidden") quote.hidden = true;
    if (reason === "wrong") Object.assign(quote, { localName: "ul" });
    if (reason === "released") sample.release();
    h.pending.shift()!();
    expect(h.ranges("value").map((r) => r.value)).toEqual(
      reason === "valid" ? ["42"] : []
    );
    h.dispose();
  }
});

test("alternating quotes and lists do not displace eligible neighbours", async () => {
  const source =
    "> - > ~~~js\n>   > 11\n>   > ~~~\n> - ~~~js\n>   22\n>   ~~~\n\n- > - ~~~js\n  >   33\n  >   ~~~\n- > ~~~js\n  > 44\n  > ~~~";
  const h = harness(["11", "22", "33", "44"], false, [], source);
  h.see();
  await Promise.resolve();
  expect(h.requests).toEqual([["22", "44"]]);
  h.dispose();
});

test("indented mixed breaks align real highlights with visible text after folding", async () => {
  const source = "  ~~~js\n  // 中文🙂\r  \n  const n = 42;\r\n  ~~~";
  const value = "// 中文🙂\n\nconst n = 42;";
  const h = harness([value], false, [], source);
  h.see();
  await Promise.resolve();
  expect(h.requests).toEqual([[value]]);
  h.pending.shift()!();
  expect(h.ranges("keyword").map((r) => r.value)).toContain("const");
  expect(h.ranges("value").map((r) => r.value)).toEqual(["42"]);
  h.samples[0].pre.hidden = true;
  h.toggle();
  expect(h.ranges("value")).toEqual([]);
  h.samples[0].pre.hidden = false;
  h.toggle();
  await Promise.resolve();
  h.pending.shift()!();
  expect(h.ranges("value").map((r) => r.value)).toEqual(["42"]);
  expect(h.samples[0].text.data).toBe(value);
  h.dispose();
});

test("reader leaves text and search unchanged, ignores dense lines and releases its own ranges", async () => {
  const text =
    "const n = 42; // 中文🙂\r\n" + "1+".repeat(129) + "\r\nlet s = 'ok';";
  const h = harness([text]);
  expect(h.state().loads).toBe(0);
  h.see();
  await Promise.resolve();
  h.pending.shift()!();
  expect(h.ranges("value").map((r) => r.value)).toEqual(["42"]);
  expect(h.highlights.get("agentic-code-keyword")!.priority).toBeLessThan(0);
  expect(h.ranges("string")[0].value).toBe("'ok'");
  expect(h.samples[0].text.data).toBe(text);
  const other = { priority: 1, ranges: [] };
  h.highlights.set("agentic-reader-find", other);
  h.highlights.set("agentic-code-name", other);
  h.samples[0].block.hidden = true;
  h.toggle();
  expect([...h.highlights.keys()].sort()).toEqual([
    "agentic-code-name",
    "agentic-reader-find",
  ]);
  h.dispose();
  expect(h.state()).toEqual({ loads: 1, terminated: 1, disconnected: true });
});

test("folding a short neighbour admits the full long block and unfolding evicts it", async () => {
  const long = "42".padEnd(4096);
  const h = harness([long, "7"]);
  h.see();
  await Promise.resolve();
  expect(h.requests).toEqual([["7"]]);
  h.pending.shift()!();
  h.samples[1].pre.hidden = true;
  h.toggle();
  await Promise.resolve();
  expect(h.requests[1]).toEqual([long]);
  h.pending.shift()!();
  expect(h.ranges("value").map((r) => r.value)).toEqual(["42"]);
  h.samples[1].pre.hidden = false;
  h.toggle();
  await Promise.resolve();
  expect(h.requests[2]).toEqual(["7"]);
  h.pending.shift()!();
  expect(h.ranges("value").map((r) => r.value)).toEqual(["7"]);
  h.dispose();
});

test("reader selects the shortest eligible long block without stealing short block slots", async () => {
  const values = [
    "1".padEnd(4096),
    "2",
    "3".padEnd(2049),
    "4".padEnd(2046),
    "5".padEnd(2049),
  ];
  const h = harness(values);
  h.see();
  await Promise.resolve();
  expect(h.requests[0]).toEqual(values.slice(1, 4));
  h.dispose();
  const many = harness([values[2], "1", "2", "3", "4"]);
  many.see();
  await Promise.resolve();
  expect(many.requests[0]).toEqual(["1", "2", "3", "4"]);
  many.dispose();
});

test("visible work follows document order and budgets, fold and page teardown reject old replies", async () => {
  const values = ["1", "2", "3", "4", "5"];
  const h = harness(values);
  h.see();
  await Promise.resolve();
  h.samples[0].pre.hidden = true;
  h.toggle();
  await Promise.resolve();
  expect(h.requests).toEqual([values.slice(0, 4), values.slice(1)]);
  h.pending.shift()!();
  expect(h.highlights.size).toBe(0);
  h.dispose();
  h.pending.shift()!();
  expect(h.highlights.size).toBe(0);
  const large = harness(["1".repeat(2048), "2".repeat(2048), "3"]);
  large.see();
  await Promise.resolve();
  expect(large.requests[0]).toHaveLength(2);
  large.dispose();
});

test("import failure retries on fresh visibility and validates snapshot, owner and text on delivery", async () => {
  for (const reason of ["text", "owner", "snapshot"]) {
    const h = harness(["42"], true);
    h.see();
    await Promise.resolve();
    expect(h.requests).toHaveLength(0);
    h.see(false);
    h.see();
    await Promise.resolve();
    expect(h.state().loads).toBe(2);
    if (reason === "text") h.samples[0].text.data = "43";
    if (reason === "owner") h.samples[0].release();
    if (reason === "snapshot") h.invalidate();
    h.pending.shift()!();
    expect(h.highlights.size).toBe(0);
    h.dispose();
  }
});

test("reader highlights JSX and TSX in place alongside an unsupported label", async () => {
  const values = [
    '<button title="你好">点我🙂</button>',
    "const x: User = <Card id={42} />;",
    "<Card id={42} />",
  ];
  const h = harness(values, false, ["JsX 示例", "tsx", "tsxx"]);
  h.see();
  await Promise.resolve();
  h.pending.shift()!();
  expect(h.requests).toEqual([values.slice(0, 2)]);
  const colors = (key: string) => h.ranges(key).map((r) => r.value);
  expect(colors("name")).toEqual([
    "button",
    "title",
    "button",
    "x",
    "User",
    "Card",
    "id",
  ]);
  expect(colors("string")).toEqual(['"你好"']);
  expect(colors("value")).toEqual(["42"]);
  expect(h.samples.map((s) => s.text.data)).toEqual(values);
  h.dispose();
});

test("reader assigns TypeScript to raw aliases only and keeps dialects through folding", async () => {
  const t = "type Size = number;";
  const h = harness([t, t, t, t], false, [
    "TS 示例",
    "js",
    "typescript",
    "tsxx",
  ]);
  h.see();
  await Promise.resolve();
  h.pending.shift()!();
  const names = () => h.ranges("name").map((r) => r.value);
  expect(names()).toEqual(["Size", "number", "Size", "number"]);
  expect(h.requests[0]).toEqual([t, t, t]);
  h.samples[0].pre.hidden = true;
  h.toggle();
  await Promise.resolve();
  expect(h.pending).toHaveLength(0);
  expect(names()).toEqual(["Size", "number"]);
  expect(h.state().loads).toBe(1);
  h.dispose();
});

test("reader combines independent JSON and JS colors in source order and clears folded rows", async () => {
  const text = '{"标题":"中文🙂","ok":true,"n":42}';
  const h = harness([text, "7", "99", "3", "5"], false, [
    "JSON 示例",
    "js",
    "jsonx",
    "json",
    "js",
  ]);
  h.see();
  await Promise.resolve();
  expect(h.requests).toEqual([
    [text, "3"],
    ["7", "5"],
  ]);
  const numbers = () => h.ranges("value").map((r) => r.value);
  h.pending.pop()!();
  expect(numbers()).toEqual(["7", "5"]);
  h.pending.shift()!();
  expect(numbers()).toEqual(["true", "42", "7", "3", "5"]);
  expect(h.ranges("name").map((r) => r.value)).toEqual([
    '"标题"',
    '"ok"',
    '"n"',
  ]);
  expect(h.samples[0].text.data).toBe(text);
  h.samples[0].pre.hidden = true;
  h.samples[3].pre.hidden = true;
  h.toggle();
  await Promise.resolve();
  expect(h.pending).toHaveLength(0);
  expect(numbers()).toEqual(["7", "5"]);
  expect(h.state().terminated).toBe(1);
  h.dispose();
  expect(h.state().terminated).toBe(2);
});

test("C and C++ share a load but retain distinct keywords in the reader", async () => {
  const first =
    "int class = 42;\r\n// 中文🙂\rint x = _Generic(1, int: class, default: 0);";
  const second = "class Box {};";
  const sources = [first, "17", second];
  const h = harness(sources, true, ["C 示例", "js", "cpp"]);
  h.see();
  await Promise.resolve();
  h.pending.shift()!();
  expect(h.ranges("value").map((r) => r.value)).toEqual(["17"]);
  h.see();
  await Promise.resolve();
  expect(h.requests).toEqual([["17"], [first, second]]);
  h.pending.shift()!();
  expect(h.ranges("comment").map((r) => r.value)).toEqual(["// 中文🙂"]);
  expect(h.ranges("keyword").map((r) => r.value)).toEqual([
    "_Generic",
    "default",
    "class",
  ]);
  expect(h.samples.map((s) => s.text.data)).toEqual(sources);
  h.dispose();
  expect(h.state().terminated).toBe(2);
});

test("C++ aliases share retries and retain mixed endings inside raw strings", async () => {
  const first = "#include <iostream>\r\n// 中文🙂\rint n = 42;";
  const second = 'auto s = R"tag(第一行\r\n第二行)tag";';
  const sources = [first, "17", second];
  const h = harness(sources, true, ["C++ 示例", "js", "CpP"]);
  h.see();
  await Promise.resolve();
  h.pending.shift()!();
  expect(h.ranges("value").map((r) => r.value)).toEqual(["17"]);
  h.see();
  await Promise.resolve();
  expect(h.requests).toEqual([["17"], [first, second]]);
  h.pending.shift()!();
  expect(h.ranges("comment").map((r) => r.value)).toEqual(["// 中文🙂"]);
  expect(h.ranges("string").map((r) => r.value)).toEqual([
    "<iostream>",
    'R"tag(第一行\r\n第二行)tag"',
  ]);
  expect(h.ranges("keyword").map((r) => r.value)).toEqual(["#include", "auto"]);
  expect(h.ranges("value").map((r) => r.value)).toEqual(["42", "17"]);
  expect(h.samples.map((s) => s.text.data)).toEqual(sources);
  h.dispose();
  expect(h.state().terminated).toBe(2);
});

test("Rust aliases share retries without blocking JavaScript or changing offsets", async () => {
  const first = 'fn main() {\r\n// 中文🙂\rprintln!("茶");\n}';
  const second = "#[derive(Debug)]\nstruct A { n: i32 }";
  const sources = [first, "17", second];
  const h = harness(sources, true, ["RuSt 示例", "js", "RS"]);
  h.see();
  await Promise.resolve();
  h.pending.shift()!();
  expect(h.ranges("value").map((r) => r.value)).toEqual(["17"]);
  h.see();
  await Promise.resolve();
  expect(h.requests).toEqual([["17"], [first, second]]);
  h.pending.shift()!();
  expect(h.ranges("comment").map((r) => r.value)).toEqual(["// 中文🙂"]);
  expect(h.ranges("string").map((r) => r.value)).toEqual(['"茶"']);
  expect(h.ranges("keyword").map((r) => r.value)).toEqual([
    "fn",
    "println",
    "!",
    "#[derive(Debug)]",
    "struct",
  ]);
  expect(h.samples.map((s) => s.text.data)).toEqual(sources);
  h.dispose();
  expect(h.state().terminated).toBe(2);
});

test("Java retries separately from JavaScript and preserves mixed line endings", async () => {
  const source = 'class 茶 {\r\n// 中文🙂\rint n = 42;\nString s = "茶";\r\n}';
  const h = harness([source, "17"], true, ["JaVa 示例", "JavaScript"]);
  h.see();
  await Promise.resolve();
  h.pending.shift()!();
  expect(h.ranges("value").map((r) => r.value)).toEqual(["17"]);
  h.see();
  await Promise.resolve();
  expect(h.requests).toEqual([["17"], [source]]);
  h.pending.shift()!();
  expect(h.ranges("comment").map((r) => r.value)).toEqual(["// 中文🙂"]);
  expect(h.ranges("string").map((r) => r.value)).toEqual(['"茶"']);
  expect(h.ranges("value").map((r) => r.value)).toEqual(["42", "17"]);
  expect(h.samples[0].text.data).toBe(source);
  h.dispose();
  expect(h.state().terminated).toBe(2);
});

test("Go aliases retry together without affecting JS or consuming the line after a comment", async () => {
  const first = 'package main\r\n// 中文🙂\rfunc main() { println("茶") }';
  const second = "type 茶 struct { N int }\nvar n = 42";
  const values = [first, "17", second];
  const h = harness(values, true, ["gO 示例", "js", "GoLang"]);
  h.see();
  await Promise.resolve();
  h.pending.shift()!();
  expect(h.ranges("value").map((r) => r.value)).toEqual(["17"]);
  expect(h.ranges("name")).toEqual([]);
  h.see();
  await Promise.resolve();
  expect(h.requests).toEqual([["17"], [first, second]]);
  h.pending.shift()!();
  expect(h.ranges("name").map((r) => r.value)).toEqual([
    "main",
    "main",
    "茶",
    "N",
    "int",
    "n",
  ]);
  expect(h.ranges("comment").map((r) => r.value)).toEqual(["// 中文🙂"]);
  expect(h.ranges("string").map((r) => r.value)).toEqual(['"茶"']);
  expect(h.ranges("value").map((r) => r.value)).toEqual(["17", "42"]);
  expect(h.samples.map((s) => s.text.data)).toEqual(values);
  h.dispose();
  expect(h.state().terminated).toBe(2);
});

test("Shell aliases share retries and preserve offsets across mixed newlines", async () => {
  const first = '#!/bin/sh\r\nname="茶🙂"\recho $name # 注释';
  const second = "git status --short\necho {{input}}";
  const values = [first, "17", second, "if true; then echo ok; fi"];
  const h = harness(values, true, ["Sh 示例", "js", "BaSH", "shell"]);
  h.see();
  await Promise.resolve();
  h.pending.shift()!();
  expect(h.ranges("value").map((r) => r.value)).toEqual(["17"]);
  expect(h.ranges("name")).toEqual([]);
  h.see();
  await Promise.resolve();
  expect(h.requests).toEqual([["17"], [first, second, values[3]]]);
  h.pending.shift()!();
  expect(h.ranges("name").map((r) => r.value)).toEqual([
    "name",
    "echo",
    "$name",
    "git",
    "echo",
    "{{input}}",
    "true",
    "echo",
  ]);
  expect(h.ranges("keyword").map((r) => r.value)).toEqual([
    "=",
    "if",
    "then",
    "fi",
  ]);
  expect(h.ranges("comment").map((r) => r.value)).toEqual([
    "#!/bin/sh",
    "# 注释",
  ]);
  expect(h.ranges("string").map((r) => r.value)).toEqual(['"茶🙂"']);
  expect(h.samples.map((s) => s.text.data)).toEqual(values);
  h.dispose();
  expect(h.state().terminated).toBe(2);
});

test("YAML aliases retry together and leave scalar content and adjacent JS intact", async () => {
  const first = 'name: &demo "中文🙂" # 注释\ncopy: *demo';
  const second = "body: |-\n  <b>原文</b>\ntag: !!str 42";
  const h = harness([first, "17", second], true, ["YmL 示例", "js", "YAML"]);
  h.see();
  await Promise.resolve();
  h.pending.shift()!();
  expect(h.ranges("value").map((r) => r.value)).toEqual(["17"]);
  expect(h.ranges("name")).toEqual([]);
  h.see();
  await Promise.resolve();
  expect(h.requests).toEqual([["17"], [first, second]]);
  h.pending.shift()!();
  expect(h.ranges("name").map((r) => r.value)).toEqual([
    "name",
    "&demo",
    "copy",
    "*demo",
    "body",
    "tag",
    "!!str",
  ]);
  expect(h.ranges("comment").map((r) => r.value)).toEqual(["# 注释"]);
  expect(h.ranges("string").map((r) => r.value)).toEqual(['"中文🙂"', "|-"]);
  expect(h.samples.map((s) => s.text.data)).toEqual([first, "17", second]);
  h.dispose();
  expect(h.state().terminated).toBe(2);
});

test("XML retries without decoding entities, CDATA or adjacent HTML", async () => {
  const first =
    '<?xml version="1.0"?>\r\n<note lang="zh">\r<!-- 中文🙂\r\n第二行 -->\n<text>茶 &amp; &#65;</text>\n</note>';
  const second = "<x:box><![CDATA[<em>茶\r🙂</em>]]></wrong>";
  const htmlText = "<p>literal</p>";
  const sources = [first, htmlText, second];
  const h = harness(sources, true, ["XmL 示例", "html", "XML"]);
  h.see();
  await Promise.resolve();
  h.pending.shift()!();
  expect(h.ranges("name").map((r) => r.value)).toEqual(["p", "p"]);
  h.see();
  await Promise.resolve();
  expect(h.requests).toEqual([[htmlText], [first, second]]);
  h.pending.shift()!();
  const colors = (key: string) => h.ranges(key).map((r) => r.value);
  expect(colors("comment")).toEqual(["<!-- 中文🙂\r\n第二行 -->"]);
  expect(colors("string")).toEqual([
    '"zh"',
    "&amp;",
    "&#65;",
    "<![CDATA[<em>茶\r🙂</em>]]>",
  ]);
  expect(colors("name")).toEqual([
    "note",
    "lang",
    "text",
    "text",
    "note",
    "p",
    "p",
    "x:box",
    "wrong",
  ]);
  expect(h.samples.map((s) => s.text.data)).toEqual(sources);
  h.dispose();
  expect(h.state().terminated).toBe(2);
});

test("HTML and htm retry together without changing literal markup or adjacent CSS", async () => {
  const body = '<p id="demo">中文🙂 &amp;</p><!-- 注释 -->';
  const script = "<script>document.body.hidden = true</script>";
  const cssText = "p { color: #39a }";
  const h = harness([body, cssText, script, "17"], true, [
    "HtML 示例",
    "css",
    "htm",
    "js",
  ]);
  h.see();
  await Promise.resolve();
  for (const send of h.pending.splice(0).reverse()) send();
  const names = () => h.ranges("name").map((r) => r.value);
  expect(names()).toEqual(["p", "color"]);
  h.see();
  await Promise.resolve();
  expect(h.requests).toEqual([[cssText], ["17"], [body, script]]);
  h.pending.shift()!();
  expect(names()).toEqual(["p", "id", "p", "p", "color", "script", "script"]);
  expect(h.ranges("string").map((r) => r.value)).toEqual(['"demo"', "&amp;"]);
  expect(h.samples.map((s) => s.text.data)).toEqual([
    body,
    cssText,
    script,
    "17",
  ]);
  h.dispose();
  expect(h.state().terminated).toBe(3);
});

test("CSS remains inert and retries independently of three other modules", async () => {
  const body = "body { display: none; color: #39a } /* 主题🙂 */";
  const h = harness([body, "17", "23", "42"], true, [
    "CsS 示例",
    "ts",
    "json",
    "py",
  ]);
  h.see();
  await Promise.resolve();
  for (const send of h.pending.splice(0).reverse()) send();
  const values = () => h.ranges("value").map((r) => r.value);
  expect(values()).toEqual(["17", "23", "42"]);
  expect(h.samples[0].text.data).toBe(body);
  h.see();
  await Promise.resolve();
  expect(h.requests).toEqual([["17"], ["23"], ["42"], [body]]);
  h.pending.shift()!();
  expect(values()).toEqual(["none", "#39a", "17", "23", "42"]);
  expect(h.ranges("name").map((r) => r.value)).toEqual([
    "body",
    "display",
    "color",
  ]);
  expect(h.ranges("comment").map((r) => r.value)).toEqual(["/* 主题🙂 */"]);
  expect(h.samples[0].text.data).toBe(body);
  h.dispose();
  expect(h.state().terminated).toBe(4);
});

test("reader retries a missing Python module without disturbing two other languages", async () => {
  const body = 'def greet():\n    return "中文🙂" # 问候';
  const h = harness([body, "17", "23", "42"], true, [
    "Py 示例",
    "ts",
    "json",
    "PYTHON",
  ]);
  h.see();
  await Promise.resolve();
  for (const send of h.pending.splice(0).reverse()) send();
  const values = () => h.ranges("value").map((r) => r.value);
  expect(values()).toEqual(["17", "23"]);
  expect(h.samples[0].text.data).toBe(body);
  h.see();
  await Promise.resolve();
  expect(h.requests).toEqual([["17"], ["23"], [body, "42"]]);
  h.pending.shift()!();
  expect(values()).toEqual(["17", "23", "42"]);
  expect(h.ranges("keyword").map((r) => r.value)).toEqual(["def", "return"]);
  expect(h.ranges("comment").map((r) => r.value)).toEqual(["# 问候"]);
  expect(h.samples[0].text.data).toBe(body);
  h.dispose();
  expect(h.state().terminated).toBe(3);
});

test("a missing JSON module does not prevent JS colors and fresh visibility retries only JSON", async () => {
  const h = harness(["42", "17"], true, ["json", "js"]);
  h.see();
  await Promise.resolve();
  h.pending.shift()!();
  expect(h.ranges("value").map((r) => r.value)).toEqual(["17"]);
  h.see();
  await Promise.resolve();
  expect(h.requests).toEqual([["17"], ["42"]]);
  for (const send of h.pending) send();
  expect(h.ranges("value").map((r) => r.value)).toEqual(["42", "17"]);
  expect(h.state().loads).toBe(3);
  h.dispose();
});

test("persistent row failures stay isolated across reader fold, scroll and mixed retries", async () => {
  const h = harness(["11", "22", "33", "44"], false, [
    "js",
    "js",
    "json",
    "ts",
  ]);
  h.broken.add("22");
  h.show(0, 1, 2);
  await Promise.resolve();
  for (let i = 0; i < 8; i++) {
    while (h.pending.length) h.pending.shift()!();
    h.toggle();
  }
  expect(h.requests.filter((batch) => batch.includes("22"))).toHaveLength(3);
  expect(h.requests.filter((batch) => batch.includes("11"))).toHaveLength(1);
  const values = () => h.ranges("value").map((r) => r.value);
  expect(values()).toEqual(["11", "33"]);
  h.samples[1].pre.hidden = true;
  h.toggle();
  h.samples[1].pre.hidden = false;
  h.toggle();
  h.show();
  h.show(1, 3);
  expect(h.requests[h.requests.length - 1]).toEqual(["44"]);
  h.failNextRange();
  h.pending.shift()!();
  h.toggle();
  expect(h.pending).toHaveLength(0);
  expect(values()).toEqual(["44"]);
  expect(h.requests.filter((batch) => batch.includes("22"))).toHaveLength(3);
  h.dispose();
});

test("reader reuses ranges across overlap, partial fold and search reveal in source order", async () => {
  const h = harness(["11", "22", "33", "44"], false, [
    "js",
    "ts",
    "json",
    "js",
  ]);
  const values = () => h.ranges("value");
  const search = { priority: 0, ranges: [{ value: "22" }] };
  h.highlights.set("agentic-reader-find", search);
  h.show(0, 1);
  await Promise.resolve();
  h.pending.shift()!();
  const kept = values()[1];
  h.show(1, 2, 3);
  await Promise.resolve();
  expect(values().map((r) => r.value)).toEqual(["22"]);
  expect(values()[0]).toBe(kept);
  expect(h.requests).toEqual([["11", "22"], ["44"], ["33"]]);
  h.pending.shift()!();
  expect(values().map((r) => r.value)).toEqual(["22", "44"]);
  h.pending.shift()!();
  expect(values().map((r) => r.value)).toEqual(["22", "33", "44"]);
  expect(h.created()).toBe(4);
  h.samples[2].pre.hidden = true;
  h.toggle();
  expect(h.pending).toHaveLength(0);
  expect(values().map((r) => r.value)).toEqual(["22", "44"]);
  expect(h.state().terminated).toBe(1);
  h.samples[2].pre.hidden = false;
  h.toggle();
  expect(h.requests[3]).toEqual(["33"]);
  h.pending.shift()!();
  expect(values()[0]).toBe(kept);
  expect(h.created()).toBe(5);
  expect(h.highlights.get("agentic-code-value")!.priority).toBeLessThan(
    search.priority
  );
  expect(h.highlights.get("agentic-reader-find")).toBe(search);
  h.dispose();
  expect([...h.highlights.values()]).toEqual([search]);
});

test("reader keeps the full viewport budget even for completed empty and clipped rows", async () => {
  const blank = " ".repeat(2048),
    dense = "1+".repeat(1024);
  const h = harness([blank, dense, "33", "44", "55", "66"]);
  h.see();
  await Promise.resolve();
  h.pending.shift()!();
  expect(h.requests).toEqual([[blank, dense]]);
  expect(h.created()).toBe(0);
  h.show(1, 2, 3, 4, 5);
  expect(h.requests[1]).toEqual(["33", "44", "55"]);
  h.pending.shift()!();
  expect(h.created()).toBe(3);
  h.show(0, 1, 2, 3, 4, 5);
  expect(h.highlights.size).toBe(0);
  expect(h.requests[2]).toEqual([blank]);
  h.dispose();
});

test("old requests cannot repaint or clear a newer overlap, and invalid delivery drops retained ranges", async () => {
  for (const reason of ["text", "owner", "snapshot", "dispose"]) {
    const h = harness(["11", "22", "33"]);
    h.show(0);
    await Promise.resolve();
    h.pending.shift()!();
    h.show(0, 1);
    h.show(0, 2);
    expect(h.requests).toEqual([["11"], ["22"], ["33"]]);
    h.pending.shift()!();
    expect(h.ranges("value").map((r) => r.value)).toEqual(["11"]);
    if (reason === "text") h.samples[0].text.data = "99";
    if (reason === "owner") h.samples[0].release();
    if (reason === "snapshot") h.invalidate();
    if (reason === "dispose") h.dispose();
    h.pending.shift()!();
    expect(h.highlights.size).toBe(0);
    expect(h.created()).toBe(1);
    h.dispose();
  }
});

test("transient paint failure retries the missing block without reparsing or interrupting a neighbour", async () => {
  const h = harness(["11", "22", "33"], false, ["js", "ts", "json"]);
  h.see();
  await Promise.resolve();
  h.failNextRange();
  h.pending.shift()!();
  const ranges = () => h.ranges("value");
  const kept = ranges()[0];
  expect(kept.value).toBe("22");
  h.failNextRange();
  h.see();
  expect(h.requests).toHaveLength(2);
  expect(h.state().terminated).toBe(0);
  h.pending.shift()!();
  expect(ranges().map((r) => r.value)).toEqual(["22", "33"]);
  h.see();
  expect(h.requests).toEqual([["11", "22"], ["33"]]);
  expect(h.pending).toHaveLength(0);
  expect(ranges().map((r) => r.value)).toEqual(["11", "22", "33"]);
  expect(ranges()[1]).toBe(kept);
  h.dispose();
});

test("all four visible slots use the same fixed palette and preserve search priority", async () => {
  const css = await Bun.file(
    import.meta.dir + "/../mainview/reader.css"
  ).text();
  const h = harness(
    Array.from(
      { length: FENCE_LIMIT.blocks },
      (_, i) => "const v" + i + " = " + i + " + '中'; // test"
    )
  );
  h.see();
  await Promise.resolve();
  h.pending.shift()!();
  for (let i = 0; i < FENCE_LIMIT.blocks; i++)
    for (const name of Object.keys(fenceTokens)) {
      const key = "agentic-code-" + name + (i ? "-" + i : "");
      expect(h.highlights.get(key)!.priority).toBeLessThan(0);
      const rule = css.split("::highlight(" + key + ")")[1].split("}")[0];
      expect(rule).toContain("color: var(--fence-" + name + ")");
    }
  h.dispose();
  expect(h.highlights.size).toBe(0);
});

test("repeated range and constructor failures stop per block, across fold and re-entry", async () => {
  for (const phase of ["range", "constructor"]) {
    const h = harness(["11", "22", "33"], false, ["js", "ts", "json"]);
    const attempts = phase === "range" ? h.rangeTries : h.markTries;
    (phase === "range" ? h.badRanges : h.badMarks).add("22");
    h.see();
    await Promise.resolve();
    h.pending.shift()!();
    h.pending.shift()!();
    expect(attempts.filter((t) => t === "22")).toHaveLength(1);
    for (let i = 0; i < 12; i++) h.toggle();
    expect(h.requests).toEqual([["11", "22"], ["33"]]);
    expect(h.ranges("value").map((r) => r.value)).toEqual(["11", "33"]);
    h.samples[1].pre.hidden = true;
    h.toggle();
    h.samples[1].pre.hidden = false;
    h.toggle();
    h.show();
    h.show(1);
    expect(h.pending).toHaveLength(0);
    expect(attempts.filter((t) => t === "22")).toHaveLength(3);
    expect(h.highlights.size).toBe(0);
    h.dispose();
  }
});

test("a registry error affects one colour only and never removes another owner's entry", async () => {
  for (const permanent of [true, false]) {
    const h = harness(["const k = 11;", "22"]);
    const search = { priority: 0, ranges: [{ value: "11" }] };
    h.highlights.set("agentic-reader-find", search);
    const set = h.highlights.set.bind(h.highlights);
    let count = 0;
    h.highlights.set = (key, mark) => {
      set(key, mark);
      if (mark.ranges[0].value === "11" && (++count === 1 || permanent))
        throw Error("failed after registration");
      return h.highlights;
    };
    h.see();
    await Promise.resolve();
    h.pending.shift()!();
    const other = h.ranges("value")[0];
    expect(other.value).toBe("22");
    expect(h.ranges("name")[0].value).toBe("k");
    const created = h.created();
    for (let i = 0; i < 15; i++) h.see();
    expect(count).toBe(permanent ? 3 : 2);
    expect(h.requests).toHaveLength(1);
    expect(h.created()).toBe(created);
    expect(h.ranges("value")).toContain(other);
    expect(h.ranges("value").map((r) => r.value)).toEqual(
      permanent ? ["22"] : ["11", "22"]
    );
    expect(h.highlights.get("agentic-reader-find")).toBe(search);
    h.dispose();
    expect([...h.highlights.values()]).toEqual([search]);
  }
});

test("a slot occupied before initial paint, retry or reuse is left alone", async () => {
  for (const phase of ["initial", "retry", "reuse"]) {
    const h = harness(["11", "22"]);
    const key = "agentic-code-value";
    const external = { priority: 0, ranges: [{ value: "external" }] };
    if (phase === "initial") h.highlights.set(key, external);
    if (phase === "retry") h.badMarks.add("11");
    h.show(0);
    await Promise.resolve();
    h.pending.shift()!();
    if (phase !== "initial") h.highlights.set(key, external);
    h.badMarks.clear();
    if (phase === "reuse") {
      h.show(1);
      h.pending.shift()!();
    }
    for (let i = 0; i < 5; i++) h.toggle();
    expect(h.highlights.get(key)).toBe(external);
    h.dispose();
    expect(h.highlights.get(key)).toBe(external);
  }
});

test("synchronous refresh during registration never duplicates or leaks highlights", async () => {
  for (const phase of ["dispose", "hide", "toggle", "invalidate"]) {
    const h = harness(["const k = 11;", "22"]);
    const set = h.highlights.set.bind(h.highlights);
    let count = 0;
    h.highlights.set = (key, mark) => {
      set(key, mark);
      if (++count === 1) {
        if (phase === "dispose") h.dispose();
        if (phase === "hide") h.see(false);
        if (phase === "toggle") h.toggle();
        if (phase === "invalidate") h.invalidate();
      }
      return h.highlights;
    };
    h.see();
    await Promise.resolve();
    h.pending.shift()!();
    expect(count).toBe(phase === "toggle" ? 4 : 1);
    expect(h.highlights.size).toBe(phase === "toggle" ? 4 : 0);
    h.dispose();
    expect(h.highlights.size).toBe(0);
  }
});

test("a visibility change during a paint retry supersedes the original refresh", async () => {
  const h = harness(["11", "22"]);
  h.badMarks.add("11");
  h.show(0);
  await Promise.resolve();
  h.pending.shift()!();
  h.badMarks.clear();
  const set = h.highlights.set.bind(h.highlights);
  h.highlights.set = (key, mark) => {
    set(key, mark);
    if (mark.ranges[0].value === "11") h.show(1);
    return h.highlights;
  };
  h.toggle();
  expect(h.requests).toEqual([["11"], ["22"]]);
  h.pending.shift()!();
  expect(h.ranges("value").map((range) => range.value)).toEqual(["22"]);
  h.dispose();
  expect(h.highlights.size).toBe(0);
});

test("a newer viewport during deletion keeps its overlapping block", async () => {
  const h = harness(["const a = 11;", "22", "33"]);
  h.show(0, 1);
  await Promise.resolve();
  h.pending.shift()!();
  const remove = h.highlights.delete.bind(h.highlights);
  let count = 0;
  h.highlights.delete = (key) => {
    const result = remove(key);
    if (++count === 1) h.show(1);
    return result;
  };
  h.show(2);
  h.show(1);
  expect(h.ranges("value").map((range) => range.value)).toEqual(["22"]);
  expect(h.highlights.size).toBe(1);
  expect(h.requests).toHaveLength(1);
  h.dispose();
  expect(h.highlights.size).toBe(0);
});

test("returning to the prior viewport during deletion repaints only the released block", async () => {
  const h = harness(["11", "22", "33"]);
  h.show(0, 1);
  await Promise.resolve();
  h.pending.shift()!();
  const remove = h.highlights.delete.bind(h.highlights);
  let count = 0;
  h.highlights.delete = (key) => {
    const result = remove(key);
    if (++count === 1) h.show(0, 1);
    return result;
  };
  h.show(2);
  expect(h.requests).toEqual([["11", "22"], ["11"]]);
  h.pending.shift()!();
  expect(h.ranges("value").map((range) => range.value)).toEqual(["11", "22"]);
  h.dispose();
});

test("retry data is discarded on invalidation without painting stale ranges", async () => {
  for (const phase of ["owner", "text", "snapshot", "dispose"]) {
    const h = harness(["11"]);
    h.badMarks.add("11");
    h.see();
    await Promise.resolve();
    h.pending.shift()!();
    h.badMarks.clear();
    if (phase === "owner") h.samples[0].release();
    if (phase === "text") h.samples[0].text.data = "12";
    if (phase === "snapshot") h.invalidate();
    if (phase === "dispose") h.dispose();
    h.toggle();
    expect(h.markTries).toEqual(["11"]);
    expect(h.highlights.size).toBe(0);
    h.dispose();
  }
});

test("reader keeps a stable mixed batch and drops both workers on leaving", async () => {
  const h = harness(["42", "7"], false, ["json", "js"]);
  h.see();
  await Promise.resolve();
  for (let i = 0; i < 20; i++) h.see();
  h.pending.shift()!();
  for (let i = 0; i < 20; i++) h.see();
  h.pending.shift()!();
  for (let i = 0; i < 20; i++) h.see();
  expect(h.requests).toEqual([["42"], ["7"]]);
  expect(h.state().terminated).toBe(0);
  h.see(false);
  expect(h.state().terminated).toBe(2);
  expect(h.highlights.size).toBe(0);
  h.see();
  expect(h.requests).toHaveLength(4);
  h.dispose();
  for (const reply of h.pending) reply();
  expect(h.state()).toEqual({ loads: 2, terminated: 4, disconnected: true });
  expect(h.highlights.size).toBe(0);
});

test("reader reassigns in-flight JSON to its new index across a neighbouring fold", async () => {
  for (const first of [true, false]) {
    const h = harness(["11", "22", "33", "44"], false, [
      "js",
      "json",
      "json",
      "ts",
    ]);
    h.see();
    await Promise.resolve();
    h.samples[0].pre.hidden = true;
    h.toggle();
    expect(h.requests).toEqual([["11", "44"], ["22", "33"], ["44"]]);
    expect(h.state().terminated).toBe(1);
    h.pending.shift()!();
    expect(h.highlights.size).toBe(0);
    const values = () => h.ranges("value").map((r) => r.value);
    if (first) h.pending.shift()!();
    else h.pending.pop()!();
    expect(values()).toEqual(first ? ["22", "33"] : ["44"]);
    h.pending.shift()!();
    expect(values()).toEqual(["22", "33", "44"]);
    h.dispose();
    expect(h.state().terminated).toBe(3);
  }
});
