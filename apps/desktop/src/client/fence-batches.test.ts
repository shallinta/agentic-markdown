import { expect, test } from "bun:test";

import { parser as cpp } from "@lezer/cpp";
import { parser as css } from "@lezer/css";
import { parser as go } from "@lezer/go";
import { classHighlighter, highlightTree } from "@lezer/highlight";
import { parser as html } from "@lezer/html";
import { parser as java } from "@lezer/java";
import { parser } from "@lezer/json";
import { parser as python } from "@lezer/python";
import { parser as xml } from "@lezer/xml";
import { parser as yaml } from "@lezer/yaml";

import { createFenceModules } from "./fence-batches";
import { FENCE_STYLES, readFenceSpans } from "./fence-protocol";
import type { FenceWorker } from "./fence-worker-client";
import { rustGrammar } from "./rust-grammar";
import { shellGrammar } from "./shell-grammar";

for (const [language, grammar, texts] of [
  [
    "cpp",
    cpp,
    [
      '#include <iostream>\nint main() { std::cout << "茶🙂"; }',
      "template<class T> struct Box { T value; };\nBox<int> b{42};",
      "#define PI 3.14\nint f() { /* 注释 */ if (x < 0) return ",
      "1+".repeat(1024),
    ],
  ],
  [
    "rust",
    rustGrammar,
    [
      '#![allow(dead_code)] #[cfg(any(test, feature="茶"))] fn f() -> ! { std::panic!("🙂") }',
      "fn borrow<'a>(s: &'a str) -> &'a str { s }",
      "macro_rules! test { () => () }\nfn main() { /* 注释 */ let x = !false; vec![1,",
      "1+".repeat(1024),
    ],
  ],
  [
    "java",
    java,
    [
      'class 茶 { public static void main(String[] args) { System.out.println("茶🙂"); } }',
      "interface Box<T> { @Deprecated T get(); } // ok",
      "class A { char c = '茶'; /* 注释 */ void f() { if (c != 0",
      "class A { int n=" + "1+".repeat(1015) + "1}",
    ],
  ],
  [
    "go",
    go,
    [
      'package main\nimport "fmt"\nfunc main() { fmt.Println("茶🙂") }',
      "type Box[T any] struct { Value T }\nconst r = '茶'\nvar z = nil",
      "func 你好(n int) { /* 说明 */ if n > 1 { return `未结束",
      "1+".repeat(1024),
    ],
  ],
  [
    "shell",
    shellGrammar,
    [
      '#!/bin/sh\nname="中文🙂"\necho $name # 注释',
      'if true; then echo "$(pwd)"; else echo {{input}}; fi',
      "for n in a b; do echo ${n} | grep 'unfinished",
      "(".repeat(2048),
    ],
  ],
  [
    "xml",
    xml,
    [
      '<?xml version="1.0"?>\r\n<note lang="zh">\r<!-- 中文🙂\r\n第二行 -->\n<text>茶 &amp; &#65;</text>\n</note>',
      '<x:box xmlns:x="urn:demo"><x:a/><![CDATA[<em>茶\r🙂</em>]]></wrong>',
      '<!DOCTYPE note>\n<note a="unfinished',
      "<a>".repeat(682) + "  ",
    ],
  ],
  [
    "yaml",
    yaml.configure({ bufferLength: 0 }),
    [
      '%YAML 1.2\r\n---\r\nname: &demo "中文🙂" # 注释\r\ncopy: *demo\r\n...',
      "tag: !!str 42\nbody: |-\n  <b>原文</b>\n  第二行\nlist: [true, null, 1]",
      "map: { 'key': \"unfinished",
      "[".repeat(256) + "值" + "]".repeat(256),
    ],
  ],
  [
    "html",
    html,
    [
      '<!DOCTYPE html>\r\n<p lang="zh" id=demo>中文🙂 &amp; &#67;</p><!-- 注释 -->',
      "<script>document.body.hidden = true</script><style>body{display:none}</style>",
      '<?demo?><svg:path xmlns:s="x"/><i></q><a href="unfinished',
      "<b>".repeat(512),
    ],
  ],
  [
    "css",
    css,
    [
      '@namespace svg "urn:demo"; svg|a:hover { color: #39a; }',
      '@media (width > 12em) { .盒子[data-id] { margin: -2.5px 10%; content: "文字🙂"; } } /* 注释 */',
      '#x { --accent: red; color: var(--accent) !important; background: url("local.png"); }',
      "body { display: none; color: rgb(",
    ],
  ],
  [
    "python",
    python,
    [
      '@decorate\r\ndef greet(名字: str = "世界"):\r\n    return f"你好，{名字!r}🙂" # 注释',
      "class A:\n    async def fetch(self, *args, **kwargs):\n        x = 3**4*2 + a @ b\n        return await self.read()",
      "if x is not None:\n    print(",
      "1+".repeat(1024),
    ],
  ],
  [
    "json",
    parser,
    [
      '{"中文":"🙂",\r\n"array":[1.25e-2,true,false,null]}',
      '{"unfinished": [3,',
      "[".repeat(1023) + "0" + "]".repeat(1023),
    ],
  ],
] as const) {
  test(
    "local " +
      language +
      " worker matches Lezer offsets including incomplete input",
    async () => {
      const worker = new Worker(
        new URL("./" + language + "-fence.worker.ts", import.meta.url)
      );
      try {
        const payload = await new Promise<unknown>((resolve, reject) => {
          worker.onerror = reject;
          worker.onmessage = (e) => resolve(e.data);
          worker.postMessage({
            id: 3,
            texts,
            languages: texts.map(() => language),
          });
        });
        const checked = readFenceSpans(payload, 3, [...texts])!;
        expect(checked.result.blocks).toBe(texts.length);
        for (const [i, text] of texts.entries()) {
          const expected: number[] = [];
          highlightTree(
            grammar.parse(text),
            classHighlighter,
            (a, b, style) => {
              expected.push(
                a,
                b,
                FENCE_STYLES.findIndex((s) => s === style)
              );
            }
          );
          expect(checked.rows[i]).toEqual(new Uint16Array(expected));
        }
      } finally {
        worker.terminate();
      }
    }
  );
}

test("one worker keeps C identifiers distinct from C++ keywords in mixed batches", async () => {
  const texts = [
    '#include <stdio.h>\r\n// 中文🙂\rint class = 42; int template = 1; int new = 2;\nprintf("_Generic", class);',
    "template<class T> class Box { public: T value; };",
    "typedef struct { int n; } Box;\nBox b = { .n = 42 };\nint x = _Generic(1, int: 42, default: 0);\r\nint _GenericSuffix = 1; /* _Generic */\nreturn x;",
    "int f(int *restrict a) { _Bool ok = 1; if (ok) return ",
  ];
  const worker = new Worker(new URL("./cpp-fence.worker.ts", import.meta.url));
  try {
    const payload = await new Promise<unknown>((resolve, reject) => {
      worker.onerror = reject;
      worker.onmessage = (e) => resolve(e.data);
      worker.postMessage({ id: 1, texts, languages: ["c", "cpp", "c", "c"] });
    });
    const checked = readFenceSpans(payload, 1, texts)!;
    expect(checked.result.blocks).toBe(4);
    const spans = checked.rows.map((row, i) => {
      const tokens = new Map<string, string>();
      for (let j = 0; j < row!.length; j += 3)
        tokens.set(
          texts[i].slice(row![j], row![j + 1]),
          FENCE_STYLES[row![j + 2]]
        );
      return tokens;
    });
    expect(spans[0].get("#include")).toBe("tok-meta");
    expect(spans[0].get("// 中文🙂")).toBe("tok-comment");
    for (const id of ["class", "template", "new"])
      expect(spans[0].get(id)).toBe("tok-variableName");
    expect(spans[0].get('"_Generic"')).toBe("tok-string");
    for (const id of ["class", "template", "public"])
      expect(spans[1].get(id)).toBe("tok-keyword");
    expect(spans[2].get("Box")).toBe("tok-typeName");
    expect(spans[2].get("_Generic")).toBe("tok-keyword");
    expect(spans[2].get("_GenericSuffix")).toBe("tok-variableName");
    expect(spans[2].get("/* _Generic */")).toBe("tok-comment");
    expect(spans[2].get("return")).toBe("tok-keyword");
    expect(spans[3].get("restrict")).toBe("tok-keyword");
    expect(spans[3].get("_Bool")).toBe("tok-typeName");
  } finally {
    worker.terminate();
  }
});

test("C++ comments and raw strings end at original source offsets", async () => {
  const lines = [
    "#include <iostream>",
    "// 中文🙂",
    'auto s = R"tag(第一行',
    '第二行)tag";',
    "int n = 42;",
  ];
  const texts = ["\n", "\r", "\r\n"].map((eol) => lines.join(eol));
  texts.push(
    '#include <iostream>\r\n// 中文🙂\rauto s = R"tag(第一行\r\n第二行)tag";\nint n = 42;'
  );
  const worker = new Worker(new URL("./cpp-fence.worker.ts", import.meta.url));
  try {
    const payload = await new Promise<unknown>((resolve, reject) => {
      worker.onerror = reject;
      worker.onmessage = (e) => resolve(e.data);
      worker.postMessage({ id: 1, texts, languages: texts.map(() => "cpp") });
    });
    const checked = readFenceSpans(payload, 1, texts)!;
    expect(checked.result.blocks).toBe(texts.length);
    for (const [i, text] of texts.entries()) {
      const row = checked.rows[i]!;
      const spans = new Map<string, string>();
      for (let j = 0; j < row.length; j += 3)
        spans.set(text.slice(row[j], row[j + 1]), FENCE_STYLES[row[j + 2]]);
      expect(spans.get("#include")).toBe("tok-meta");
      expect(spans.get("<iostream>")).toBe("tok-string2");
      expect(spans.get("// 中文🙂")).toBe("tok-comment");
      expect(
        spans.get(text.slice(text.indexOf('R"'), text.lastIndexOf('"') + 1))
      ).toBe("tok-string2");
      expect(spans.get("42")).toBe("tok-number");
    }
  } finally {
    worker.terminate();
  }
});

test("Rust spans distinguish negation, macros and never types across raw newlines", async () => {
  const lines = [
    "fn f<'a>() -> ! {",
    "// 中文🙂",
    'let s = r#"第一行',
    '第二行"#;',
    "let b = !false; panic!(); }",
  ];
  const texts = ["\n", "\r", "\r\n"].map((eol) => lines.join(eol));
  texts.push(
    lines[0] +
      "\r\n" +
      lines[1] +
      "\r" +
      lines[2] +
      "\r\n" +
      lines[3] +
      "\n" +
      lines[4]
  );
  const worker = new Worker(new URL("./rust-fence.worker.ts", import.meta.url));
  try {
    const payload = await new Promise<unknown>((resolve, reject) => {
      worker.onerror = reject;
      worker.onmessage = (e) => resolve(e.data);
      worker.postMessage({ id: 1, texts, languages: texts.map(() => "rust") });
    });
    const checked = readFenceSpans(payload, 1, texts)!;
    expect(checked.result.blocks).toBe(4);
    for (const [i, text] of texts.entries()) {
      const row = checked.rows[i]!;
      const spans = new Map<string, string>();
      const bangs = [];
      for (let j = 0; j < row.length; j += 3) {
        const token = text.slice(row[j], row[j + 1]);
        const style = FENCE_STYLES[row[j + 2]];
        if (token === "!") bangs.push(style);
        spans.set(token, style);
      }
      expect(bangs).toEqual(["tok-typeName", "tok-operator", "tok-meta"]);
      expect(spans.get("'a")).toBe("tok-labelName");
      expect(spans.get("// 中文🙂")).toBe("tok-comment");
      expect(
        spans.get(text.slice(text.indexOf("r#"), text.lastIndexOf("#") + 1))
      ).toBe("tok-string2");
      expect(spans.get("panic")).toBe("tok-meta");
    }
  } finally {
    worker.terminate();
  }
});

test("Java comments and text blocks map back to original line endings", async () => {
  const lines = [
    "class 茶 {",
    "// 中文🙂",
    'String s = """',
    "茶",
    '""";',
    "int n = 42; }",
  ];
  const texts = ["\n", "\r", "\r\n"].map((eol) => lines.join(eol));
  texts.push(
    'class 茶 {\r\n// 中文🙂\rString s = """\n茶\r\n""";\rint n = 42; }'
  );
  const worker = new Worker(new URL("./java-fence.worker.ts", import.meta.url));
  try {
    const payload = await new Promise<unknown>((resolve, reject) => {
      worker.onerror = reject;
      worker.onmessage = (e) => resolve(e.data);
      worker.postMessage({ id: 1, texts, languages: texts.map(() => "java") });
    });
    const checked = readFenceSpans(payload, 1, texts)!;
    expect(checked.result.blocks).toBe(4);
    for (const [i, text] of texts.entries()) {
      const row = checked.rows[i]!;
      const spans = new Map<string, string>();
      for (let j = 0; j < row.length; j += 3)
        spans.set(text.slice(row[j], row[j + 1]), FENCE_STYLES[row[j + 2]]);
      expect(spans.get("// 中文🙂")).toBe("tok-comment");
      expect(
        spans.get(text.slice(text.indexOf('"'), text.lastIndexOf('"') + 1))
      ).toBe("tok-string");
      expect(spans.get("int")).toBe("tok-typeName");
      expect(spans.get("42")).toBe("tok-number");
    }
  } finally {
    worker.terminate();
  }
});

test("Go line comments and raw strings retain their exact source ranges", async () => {
  const lines = ["// 茶🙂", "var s = `第一行", "第二行`", "const n = 42"];
  const texts = ["\n", "\r", "\r\n"].map((eol) => lines.join(eol));
  texts.push("// 茶🙂\rvar s = `第一行\r\n第二行`\nconst n = 42");
  const worker = new Worker(new URL("./go-fence.worker.ts", import.meta.url));
  try {
    const payload = await new Promise<unknown>((resolve, reject) => {
      worker.onerror = reject;
      worker.onmessage = (e) => resolve(e.data);
      worker.postMessage({ id: 1, texts, languages: texts.map(() => "go") });
    });
    const checked = readFenceSpans(payload, 1, texts)!;
    expect(checked.result.blocks).toBe(4);
    for (const [i, text] of texts.entries()) {
      const row = checked.rows[i]!;
      const spans = new Map<string, string>();
      for (let j = 0; j < row.length; j += 3)
        spans.set(text.slice(row[j], row[j + 1]), FENCE_STYLES[row[j + 2]]);
      expect(spans.get("// 茶🙂")).toBe("tok-comment");
      expect(spans.get("var")).toBe("tok-keyword");
      expect(
        spans.get(text.slice(text.indexOf("`"), text.lastIndexOf("`") + 1))
      ).toBe("tok-string");
      expect(spans.get("const")).toBe("tok-keyword");
      expect(spans.get("42")).toBe("tok-number");
    }
  } finally {
    worker.terminate();
  }
});

test("Shell maps keywords and multiline strings back to exact original offsets", async () => {
  const lines = [
    "",
    "if true; then",
    'echo "茶🙂',
    '第二行"',
    "else",
    "echo no # 注释",
    "fi",
  ];
  const texts = ["\n", "\r", "\r\n"].map((eol) => lines.join(eol));
  texts.push(
    '\r\nif true; then\recho "茶🙂\r\n第二行"\nelse\r\necho no # 注释\rfi'
  );
  const worker = new Worker(
    new URL("./shell-fence.worker.ts", import.meta.url)
  );
  try {
    const payload = await new Promise<unknown>((resolve, reject) => {
      worker.onerror = reject;
      worker.onmessage = (e) => resolve(e.data);
      worker.postMessage({ id: 1, texts, languages: texts.map(() => "shell") });
    });
    const checked = readFenceSpans(payload, 1, texts)!;
    expect(checked.result.blocks).toBe(4);
    for (const [i, text] of texts.entries()) {
      const row = checked.rows[i]!;
      const tokens = (style: string) => {
        const result = [];
        for (let j = 0; j < row.length; j += 3)
          if (FENCE_STYLES[row[j + 2]] === style)
            result.push(text.slice(row[j], row[j + 1]));
        return result;
      };
      expect(tokens("tok-keyword")).toEqual(["if", "then", "else", "fi"]);
      expect(tokens("tok-comment")).toEqual(["# 注释"]);
      expect(tokens("tok-string")).toEqual([
        text.slice(text.indexOf('"'), text.lastIndexOf('"') + 1),
      ]);
      expect(tokens("tok-variableName tok-definition")).toEqual([
        "true",
        "echo",
        "echo",
      ]);
    }
  } finally {
    worker.terminate();
  }
});

test("YAML keeps keys after leading comments and isolates split emoji offsets", async () => {
  const worker = new Worker(new URL("./yaml-fence.worker.ts", import.meta.url));
  const texts = ["法]: *x 🚀!", ' # 注释\nkey: "string"\n...'];
  try {
    const payload = await new Promise<unknown>((resolve, reject) => {
      worker.onerror = reject;
      worker.onmessage = (e) => resolve(e.data);
      worker.postMessage({ id: 1, texts, languages: ["yaml", "yaml"] });
    });
    const checked = readFenceSpans(payload, 1, texts)!;
    expect(checked.result.failures).toBe(1);
    expect(checked.rows[0]).toBeNull();
    const row = checked.rows[1]!;
    const actual: string[] = [];
    for (let i = 0; i < row.length; i += 3)
      actual.push(texts[1].slice(row[i], row[i + 1]));
    expect(actual).toEqual(["# 注释", "key", ":", '"string"', "..."]);
  } finally {
    worker.terminate();
  }
});

test("pending JSON import is shared without retaining stale views or delaying JS", async () => {
  const pending = Promise.withResolvers<() => FenceWorker>();
  const loads: string[] = [];
  const requests: string[] = [];
  const stopped: string[] = [];
  const factory = (id: string) => (): FenceWorker => ({
    onmessage: null,
    onerror: null,
    onmessageerror: null,
    postMessage({ texts }) {
      requests.push(id + ":" + texts.join(","));
    },
    terminate() {
      stopped.push(id);
    },
  });
  const createView = createFenceModules((id) => {
    loads.push(id);
    return id === "json" ? pending.promise : Promise.resolve(factory(id));
  });
  const a = createView(),
    b = createView();
  const live = () => true,
    fail = () => {
      throw new Error("unexpected paint");
    };
  a.run(
    ["1".repeat(2048), "2".repeat(2048), "3"],
    ["json", "javascript", "json"],
    live,
    fail,
    { document: a, positions: [0, 1, 2] }
  );
  expect(loads).toEqual([]);
  a.run(["1"], ["json"], live, fail, { document: a, positions: [0] });
  expect(loads).toEqual(["json"]);
  b.run(["2", "3"], ["javascript", "json"], live, fail, {
    document: b,
    positions: [0, 1],
  });
  a.cancel();
  await Promise.resolve();
  expect(requests).toEqual(["javascript:2"]);
  pending.resolve(factory("json"));
  await pending.promise;
  expect(loads).toEqual(["json", "javascript"]);
  expect(requests).toEqual(["javascript:2", "json:3"]);
  b.cancel();
  expect(stopped).toEqual(["javascript", "json"]);
});

test("module failures stop per document, a successful load elsewhere allows recovery", async () => {
  let loads = 0;
  const sent: string[] = [];
  const create = createFenceModules((language) => {
    if (language === "json" && ++loads <= 3)
      return Promise.reject(new Error("missing"));
    return Promise.resolve((): FenceWorker => ({
      onmessage: null,
      onerror: null,
      onmessageerror: null,
      terminate() {
        return;
      },
      postMessage({ texts }) {
        sent.push(...texts);
      },
    }));
  });
  const document = {};
  const first = create(),
    second = create();
  for (let i = 0; i < 8; i++) {
    first.run(
      ["1"],
      ["json"],
      () => true,
      () => undefined,
      { document, positions: [i] }
    );
    second.run(
      ["1"],
      ["json"],
      () => true,
      () => undefined,
      { document, positions: [i] }
    );
    await Promise.resolve();
    expect(first.needsRetry()).toBe(i < 2);
  }
  expect(loads).toBe(3);
  const other = create();
  other.run(
    ["2"],
    ["json"],
    () => true,
    () => undefined,
    { document: {}, positions: [0] }
  );
  await Promise.resolve();
  first.run(
    ["1"],
    ["json"],
    () => true,
    () => undefined,
    { document, positions: [0] }
  );
  expect(sent).toEqual(["2", "1"]);
  first.cancel();
  other.cancel();
});

test("worker and protocol failures stop after three attempts, cancellation and late replies do not count", async () => {
  for (const cause of ["start", "send", "error", "invalid"]) {
    let starts = 0;
    const failures: (() => void)[] = [];
    let cancel = true;
    const create = createFenceModules(() =>
      Promise.resolve(() => {
        starts++;
        if (!cancel && cause === "start") throw new Error("start");
        const worker: FenceWorker = {
          onmessage: null,
          onerror: null,
          onmessageerror: null,
          terminate() {
            return;
          },
          postMessage() {
            if (!cancel && cause === "send") throw new Error("send");
            const error = this.onerror!,
              reply = this.onmessage!;
            failures.push(() =>
              cause === "invalid"
                ? reply(new MessageEvent("message", { data: {} }))
                : error({} as ErrorEvent)
            );
          },
        };
        return worker;
      })
    );
    const task = { document: {}, positions: [14] };
    const run = (v: ReturnType<typeof create>) =>
      v.run(
        ["1"],
        ["json"],
        () => true,
        () => {
          throw new Error("unexpected paint");
        },
        task
      );
    const view = create();
    run(view);
    await Promise.resolve();
    view.cancel();
    failures.shift()!();
    cancel = false;
    for (let i = 0; i < 8; i++) {
      run(view);
      failures.shift()?.();
      expect(view.needsRetry()).toBe(i < 2);
    }
    view.cancel();
    run(create());
    expect(starts).toBe(4);
  }
});

test("unattributed failures isolate same-module neighbours and retry counts across stages", async () => {
  for (const first of ["11", "22"]) {
    const sent: string[][] = [];
    let attempts = 0;
    const view = createFenceModules(() =>
      Promise.resolve((): FenceWorker => ({
        onmessage: null,
        onerror: null,
        onmessageerror: null,
        terminate() {
          return;
        },
        postMessage({ id, texts }) {
          sent.push(texts);
          if (texts.includes("22") && ++attempts <= 3)
            return this.onerror!({} as ErrorEvent);
          this.onmessage!(
            new MessageEvent("message", {
              data: {
                id,
                ms: 1,
                rows: texts.map((t) =>
                  t === "22" ? null : new Uint16Array([0, 2, 0])
                ),
              },
            })
          );
        },
      }))
    )();
    const document = {};
    const texts = first === "11" ? ["11", "22"] : ["22", "11"];
    const ok = texts.indexOf("11");
    let painted = false;
    for (let i = 0; i < 10; i++) {
      view.run(
        texts,
        ["javascript", "typescript"],
        () => true,
        (rows, waiting) => {
          if (waiting.size) expect(view.needsRetry()).toBe(false);
          if (rows[ok]) painted = true;
        },
        {
          document,
          positions: [0, 1],
          completed: texts.map((t) => t === "11" && painted),
        }
      );
      await Promise.resolve();
      expect(view.needsRetry()).toBe(i < 5);
    }
    expect(painted).toBe(true);
    expect(sent).toEqual([
      texts,
      ...texts.map((t) => [t]),
      ...Array.from({ length: 4 }, () => ["22"]),
    ]);
    view.cancel();
  }
});

function trackedView() {
  const sent: string[][] = [],
    stopped: string[] = [];
  const replies: (() => void)[] = [],
    errors: (() => void)[] = [];
  const view = createFenceModules((module) =>
    Promise.resolve((): FenceWorker => ({
      onmessage: null,
      onerror: null,
      onmessageerror: null,
      terminate() {
        stopped.push(module);
      },
      postMessage({ id, texts }) {
        const reply = this.onmessage!,
          fail = this.onerror!;
        sent.push(texts);
        errors.push(() => fail({} as ErrorEvent));
        replies.push(() =>
          reply(
            new MessageEvent("message", {
              data: {
                id,
                ms: 1,
                rows: texts.map((t) => new Uint16Array([0, t.length, 0])),
              },
            })
          )
        );
      },
    }))
  )();
  return { sent, stopped, replies, errors, view };
}

test("a fixed module keeps its original request and delivers only to the latest batch", async () => {
  const { view, sent, stopped, replies } = trackedView();
  const document = {};
  const events: unknown[] = [];
  for (let i = 0; i < 4; i++) {
    view.run(
      ["11", String(21 + i)],
      ["json", "javascript"],
      () => true,
      (rows, waiting) => events.push([i, rows.map(Boolean), [...waiting]]),
      { document, positions: [0, i + 1] }
    );
    await Promise.resolve();
  }
  expect(sent).toEqual([["11"], ["21"], ["22"], ["23"], ["24"]]);
  expect(stopped).toEqual(["javascript", "javascript", "javascript"]);
  for (const reply of replies.reverse()) reply();
  expect(events).toEqual([
    [3, [false, true], ["json"]],
    [3, [true, true], []],
  ]);
  view.cancel();
  expect(stopped).toHaveLength(5);
});

test("equal lengths cannot conceal changed document, body, dialect, order or source positions", async () => {
  for (const change of [
    "document",
    "text",
    "language",
    "order",
    "position",
    "completion",
    "cancel",
    "budget",
  ]) {
    const { view, sent, stopped, replies } = trackedView();
    const document = {};
    const events: string[] = [];
    view.run(
      ["11", "11"],
      ["javascript", "javascript"],
      () => true,
      () => events.push("old"),
      { document, positions: [1, 2] }
    );
    await Promise.resolve();
    if (change === "cancel") view.cancel();
    view.run(
      [
        change === "text"
          ? "22"
          : change === "budget"
            ? "1".repeat(2049)
            : "11",
        "11",
      ],
      [change === "language" ? "typescript" : "javascript", "javascript"],
      () => true,
      () => events.push("new"),
      {
        document: change === "document" ? {} : document,
        positions:
          change === "position" ? [1, 3] : change === "order" ? [2, 1] : [1, 2],
        completed: [change === "completion", false],
      }
    );
    expect(stopped).toEqual(["javascript"]);
    expect(sent.length).toBe(change === "budget" ? 1 : 2);
    for (const reply of replies) reply();
    expect(events).toEqual(change === "budget" ? [] : ["new"]);
    view.cancel();
  }
});

test("a parked failure counts once after handoff and stops on the third attempt", async () => {
  const { view, errors, sent } = trackedView();
  const document = {};
  const run = () =>
    view.run(
      ["11"],
      ["json"],
      () => true,
      () => {
        throw Error("unexpected paint");
      },
      { document, positions: [3] }
    );
  for (let i = 0; i < 5; i++) {
    run();
    await Promise.resolve();
    view.pause(document, [{ from: 3, to: 5, language: "json" }]);
    errors[i]?.();
    run();
    errors[i]?.();
    expect(view.needsRetry()).toBe(i < 2);
  }
  expect(sent).toHaveLength(3);
  view.cancel();
});

test("serial retries keep the remaining queue when the adjacent grammar changes", async () => {
  const { view, sent, replies, errors } = trackedView();
  const document = {};
  const events: unknown[] = [];
  const run = (n: number) =>
    view.run(
      ["11", "22", String(n)],
      ["javascript", "typescript", "json"],
      () => true,
      (rows, waiting) => events.push([n, rows.map(Boolean), [...waiting]]),
      { document, positions: [1, 2, n] }
    );
  run(30);
  await Promise.resolve();
  errors[0]();
  run(31);
  run(32);
  expect(sent).toEqual([["11", "22"], ["30"], ["11"], ["31"], ["32"]]);
  replies[2]();
  expect(sent[5]).toEqual(["22"]);
  replies[4]();
  replies[5]();
  expect(events).toEqual([
    [32, [true, false, false], ["javascript", "json"]],
    [32, [true, false, true], ["javascript"]],
    [32, [true, true, true], []],
  ]);
  view.cancel();
});
