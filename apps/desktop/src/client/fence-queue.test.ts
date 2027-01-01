import { expect, test } from "bun:test";

import { createFenceModules } from "./fence-batches";
import type { FenceLanguage } from "./fence-protocol";
import type { FenceWorker } from "./fence-worker-client";

function fixture(
  waitingPerModule = 1,
  canResume?: () => boolean,
  shareWindowBudget = false
) {
  let synchronous = false;
  const sent: string[][] = [];
  const replies: ((fail?: boolean) => void)[] = [];
  let started = 0,
    stopped = 0;
  const create = createFenceModules(
    () =>
      Promise.resolve((): FenceWorker => {
        started++;
        return {
          onmessage: null,
          onerror: null,
          onmessageerror: null,
          postMessage({ id, texts }) {
            sent.push(texts);
            const deliver = this.onmessage!;
            replies.push((fail = false) =>
              deliver(
                new MessageEvent("message", {
                  data: fail
                    ? {}
                    : {
                        id,
                        ms: 1,
                        rows: texts.map(
                          (text) => new Uint16Array([0, text.length, 0])
                        ),
                      },
                })
              )
            );
            if (synchronous) replies.pop()!();
          },
          terminate() {
            stopped++;
          },
        };
      }),
    { waitingPerModule, shareWindowBudget }
  );
  const views = Array.from({ length: 5 }, () => create(canResume));
  const paints: unknown[] = [];
  function submit(
    i: number,
    texts: string[],
    completed?: boolean[],
    live = () => true
  ) {
    const languages: FenceLanguage[] = texts.map((t) =>
      t.startsWith("s") ? "javascript" : "json"
    );
    views[i].run(
      texts,
      languages,
      live,
      (rows, waiting) => paints.push([i, rows.map(Boolean), [...waiting]]),
      { document: views[i], positions: texts.map((_, j) => 10 * j), completed }
    );
  }
  return {
    views,
    submit,
    sent,
    replies,
    paints,
    started: () => started,
    replyImmediately: () => {
      synchronous = true;
    },
    focus: (i: number) => {
      views[i].activate();
    },
    close: () => {
      for (const v of views) v.cancel();
      expect(stopped).toBe(started);
    },
  };
}

const fullJson = ["0".repeat(2048), "1".repeat(2048)];
const fullScript = ["s".repeat(2048), "s".repeat(2048)];

test("window allowance starts both grammars at the exact boundary, even across views", async () => {
  const { submit, sent, replies, paints, close } = fixture(1, () => true, true);
  submit(0, [fullJson[0]]);
  submit(1, [fullScript[0]]);
  await Promise.resolve();
  expect(sent).toEqual([[fullJson[0]], [fullScript[0]]]);
  replies[1]();
  replies[0]();
  expect(paints).toHaveLength(2);
  close();
});

test("a waiting grammar owns no worker and the latest focus wins the released budget", async () => {
  for (const active of [1, 2]) {
    const { submit, started, focus, sent, replies, paints, close } = fixture(
      1,
      () => true,
      true
    );
    submit(0, fullJson);
    submit(1, fullScript);
    submit(2, ["2"]);
    await Promise.resolve();
    focus(3 - active);
    focus(active);
    await Promise.resolve();
    expect(started()).toBe(1);
    expect(sent).toEqual([fullJson]);
    replies[0]();
    expect(sent[1]).toEqual(active === 1 ? fullScript : ["2"]);
    replies[1]();
    replies[2]();
    expect(paints.map((entry) => (entry as unknown[])[0])).toEqual([
      0,
      active,
      3 - active,
    ]);
    close();
  }
});

test("focus alone does not bypass composition-aware retry for a deferred view", async () => {
  for (const retry of [false, true]) {
    const { views, submit, focus, sent, replies, close } = fixture(
      1,
      () => true,
      true
    );
    submit(0, fullJson);
    submit(1, fullScript);
    submit(2, ["s2"]);
    await Promise.resolve();
    expect(views[2].hasDeferred()).toBe(true);
    focus(2);
    await Promise.resolve();
    if (retry) views[2].retryDeferred();
    replies[0]();
    await Promise.resolve();
    replies[1]();
    replies[2]();
    expect(sent.slice(1)).toEqual(
      retry ? [["s2"], fullScript] : [fullScript, ["s2"]]
    );
    close();
  }
});

test("a smaller newly focused job fits before the other module finishes", async () => {
  const { submit, focus, sent, replies, close } = fixture(2, () => true, true);
  submit(0, [fullJson[0]]);
  submit(1, [fullScript[0], "s"]);
  submit(2, ["s2"]);
  await Promise.resolve();
  expect(sent).toHaveLength(1);
  focus(2);
  expect(sent).toHaveLength(1);
  await Promise.resolve();
  expect(sent[1]).toEqual(["s2"]);
  replies[1]();
  expect(sent).toHaveLength(2);
  replies[0]();
  expect(sent[2]).toEqual([fullScript[0], "s"]);
  replies[2]();
  close();
});

test("window budget survives cancellation, invalid replies and automatic resumption", async () => {
  for (const action of ["cancel", "fail", "withdraw"]) {
    const { views, submit, sent, started, replies, paints, close } = fixture(
      1,
      () => true,
      true
    );
    submit(0, fullJson);
    submit(1, fullScript);
    submit(2, ["s2"]);
    await Promise.resolve();
    expect(views[2].hasDeferred()).toBe(true);
    if (action === "withdraw") {
      views[1].cancel();
      await Promise.resolve();
      expect(started()).toBe(1);
      replies[0]();
    } else {
      if (action === "cancel") views[0].cancel();
      else replies[0](true);
      replies[0]();
      expect(paints).toHaveLength(0);
      expect(sent[1]).toEqual(fullScript);
      await Promise.resolve();
      replies[1]();
    }
    await Promise.resolve();
    expect(sent[sent.length - 1]).toEqual(["s2"]);
    replies[replies.length - 1]();
    expect(paints).toHaveLength(2);
    expect(views[2].needsRetry()).toBe(false);
    close();
  }
});

test("a focus change during a live check reselects across both grammars", async () => {
  const { submit, focus, sent, replies, close } = fixture(1, () => true, true);
  let switchFocus = false;
  submit(0, fullJson);
  submit(1, fullScript, undefined, () => {
    if (switchFocus) focus(2);
    return true;
  });
  submit(2, ["2"]);
  await Promise.resolve();
  focus(1);
  switchFocus = true;
  replies[0]();
  expect(sent[1]).toEqual(["2"]);
  replies[1]();
  expect(sent[2]).toEqual(fullScript);
  replies[2]();
  close();
});

test("a live check can enqueue the already focused owner on the other lane", async () => {
  const { submit, focus, sent, replies, close } = fixture(1, () => true, true);
  let enqueue = false;
  submit(0, fullJson);
  submit(1, fullScript, undefined, () => {
    if (enqueue) {
      enqueue = false;
      submit(2, ["2"]);
    }
    return true;
  });
  await Promise.resolve();
  focus(2);
  enqueue = true;
  replies[0]();
  expect(sent[1]).toEqual(["2"]);
  replies[1]();
  expect(sent[2]).toEqual(fullScript);
  replies[2]();
  close();
});

test("a replacement during the space check retains its own notification", async () => {
  let replace = true;
  const { submit, replies, sent, close } = fixture(1, () => {
    if (replace) {
      replace = false;
      submit(3, ["D"]);
      submit(2, ["C2"]);
    }
    return true;
  });
  submit(0, ["A"]);
  submit(1, ["B"]);
  submit(2, ["C"]);
  await Promise.resolve();
  for (let i = 0; i < 4; i++) {
    replies[i]();
    await Promise.resolve();
  }
  expect(sent.flat()).toEqual(["A", "B", "D", "C2"]);
  close();
});

test("synchronous space replies keep other deferred grammars pending until the last paint", async () => {
  const { views, submit, sent, replies, replyImmediately, close } = fixture(
    1,
    () => true
  );
  submit(0, ["0", "s0"]);
  submit(1, ["1", "s1"]);
  const view = views[2];
  const paints: unknown[] = [];
  view.run(
    ["2", "s2"],
    ["json", "javascript"],
    () => true,
    (rows, waiting) => {
      paints.push([rows.map(Boolean), [...waiting]]);
      expect(view.needsRetry()).toBe(false);
      if (!waiting.size) view.cancel();
    },
    { document: view, positions: [0, 10] }
  );
  await Promise.resolve();
  expect(view.hasDeferred()).toBe(true);
  while (replies.length) replies.shift()!();
  replyImmediately();
  await Promise.resolve();
  expect(paints).toEqual([
    [[true, false], ["javascript"]],
    [[true, true], []],
  ]);
  expect(sent).toHaveLength(6);
  close();
});

test("synchronous focus retry registers both grammars and releases unsent work on blur or cancel", async () => {
  for (const next of ["continue", "blur", "cancel"]) {
    const { views, submit, replies, sent, replyImmediately, close } = fixture();
    submit(0, ["0", "s0"]);
    submit(1, ["1", "s1"]);
    const view = views[2];
    const paints: unknown[] = [];
    view.run(
      ["2", "s2"],
      ["json", "javascript"],
      () => true,
      (rows, waiting) => {
        paints.push([rows.map(Boolean), [...waiting]]);
        if (paints.length === 1) {
          view.retryDeferred();
          if (next === "blur") view.deactivate();
          if (next === "cancel") view.cancel();
        }
      },
      { document: view, positions: [0, 10] }
    );
    await Promise.resolve();
    while (replies.length) replies.shift()!();
    replyImmediately();
    view.activate();
    view.retryDeferred();
    expect(paints[0]).toEqual([[true, false], ["javascript"]]);
    expect(view.hasDeferred()).toBe(next === "blur");
    expect(sent.length).toBe(next === "continue" ? 6 : 5);
    view.activate();
    view.retryDeferred();
    if (next === "cancel") expect(paints).toHaveLength(1);
    else expect(paints[1]).toEqual([[true, true], []]);
    close();
  }
});

test("focus resumes a deferred split group and its tail, skipping a failed neighbour", async () => {
  const { views, submit, sent, replies, paints, focus, close } = fixture();
  submit(2, ["2", "3"]);
  await Promise.resolve();
  replies[0](true);
  submit(0, ["0"]);
  submit(1, ["1"]);
  submit(2, ["2", "3", "script"]);
  await Promise.resolve();
  replies[2](true);
  replies[1]();
  replies[3]();
  focus(2);
  views[2].retryDeferred();
  replies[4]();
  replies[5]();
  expect(sent).toEqual([["2", "3"], ["0"], ["script"], ["1"], ["2"], ["3"]]);
  expect(paints[paints.length - 1]).toEqual([2, [true, true, false], []]);
  expect(views[2].needsRetry()).toBe(true);
  expect(views[2].hasDeferred()).toBe(false);
  close();
});

test("only the rejected grammar retries, without spending a Worker attempt", async () => {
  const { views, submit, sent, replies, paints, close } = fixture();
  submit(0, ["0"]);
  submit(1, ["1"]);
  submit(2, ["2", "script"]);
  await Promise.resolve();
  expect(sent).toEqual([["0"], ["script"]]);
  expect(views[2].needsRetry()).toBe(false);
  replies[1]();
  expect(paints).toEqual([[2, [false, true], []]]);
  for (let n = 0; n < 5; n++) {
    expect(views[2].needsRetry()).toBe(true);
    submit(2, ["2", "script"], [false, true]);
  }
  expect(sent).toHaveLength(2);
  views[1].cancel();
  views[0].cancel();
  for (let i = 0; i < 3; i++) {
    submit(2, ["2", "script"], [false, true]);
    replies[2 + i](true);
    expect(views[2].needsRetry()).toBe(i < 2);
  }
  submit(2, ["2", "script"], [false, true]);
  expect(sent).toEqual([["0"], ["script"], ["2"], ["2"], ["2"]]);
  expect(paints).toHaveLength(1);
  close();
});

test("evicted after script paint, JSON resumes on demand without a second script request", async () => {
  const { views, submit, sent, replies, paints, focus, close } = fixture();
  submit(0, ["0"]);
  submit(1, ["1", "script"]);
  await Promise.resolve();
  replies[1]();
  expect(paints).toEqual([[1, [false, true], ["json"]]]);
  focus(2);
  submit(2, ["2"]);
  expect(views[1].needsRetry()).toBe(true);
  replies[0]();
  expect(sent[2]).toEqual(["2"]);
  submit(1, ["1", "script"], [false, true]);
  replies[2]();
  replies[3]();
  expect(sent).toEqual([["0"], ["script"], ["2"], ["1"]]);
  expect(paints).toEqual([
    [1, [false, true], ["json"]],
    [0, [true], []],
    [2, [true], []],
    [1, [true, false], []],
  ]);
  expect(views[1].needsRetry()).toBe(false);
  close();
});

test("a paused waiting job can resume after the lane becomes idle", async () => {
  const { views, submit, sent, replies, paints, close } = fixture();
  submit(0, ["0"]);
  submit(1, ["1"]);
  await Promise.resolve();
  views[1].pause(views[1], [{ from: 0, to: 1, language: "json" }]);
  replies[0]();
  expect(sent).toEqual([["0"]]);
  submit(1, ["1"]);
  expect(sent).toEqual([["0"], ["1"]]);
  replies[1]();
  expect(paints).toEqual([
    [0, [true], []],
    [1, [true], []],
  ]);
  close();
});

test("cancel and replace waiting or active views without publishing late replies", async () => {
  const { views, submit, sent, replies, paints, focus, close } = fixture(3);
  submit(0, ["0"]);
  submit(1, ["1"]);
  submit(2, ["2"]);
  submit(3, ["3"]);
  await Promise.resolve();
  submit(1, ["11"]);
  views[3].cancel();
  focus(1);
  views[0].cancel();
  replies[0]();
  expect(paints).toEqual([]);
  replies[1]();
  replies[2]();
  expect(sent).toEqual([["0"], ["11"], ["2"]]);
  expect(paints).toEqual([
    [1, [true], []],
    [2, [true], []],
  ]);
  close();
});

test("queued validity can revoke the entire view during dispatch", async () => {
  const { views, submit, sent, replies, close } = fixture(2);
  let revoke = false;
  submit(0, ["0"]);
  submit(1, ["1"], undefined, () => {
    if (revoke) views[1].cancel();
    return true;
  });
  submit(2, ["2"]);
  await Promise.resolve();
  revoke = true;
  replies[0]();
  expect(sent).toEqual([["0"], ["2"]]);
  replies[1]();
  close();
});

test("an evicted split retry leaves the rest for fresh demand", async () => {
  const { views, submit, sent, replies, focus, close } = fixture();
  submit(1, ["1", "11"]);
  await Promise.resolve();
  replies[0](true);
  submit(0, ["0"]);
  submit(1, ["1", "11"]);
  focus(2);
  submit(2, ["2"]);
  expect(views[1].needsRetry()).toBe(true);
  replies[1]();
  replies[2]();
  submit(1, ["1", "11"]);
  replies[3]();
  replies[4]();
  expect(sent).toEqual([["1", "11"], ["0"], ["2"], ["1"], ["11"]]);
  expect(views[1].needsRetry()).toBe(false);
  close();
});

test("reentrant disposal does not release another view's client", async () => {
  const { views, submit, sent, replies, paints, close } = fixture(2);
  let revoke = false;
  submit(0, ["0"]);
  submit(1, ["1"], undefined, () => {
    if (revoke) {
      revoke = false;
      views[0].cancel();
    }
    return true;
  });
  submit(2, ["2"]);
  await Promise.resolve();
  revoke = true;
  views[0].cancel();
  replies[1]();
  views[1].cancel();
  replies[2]();
  expect(sent).toEqual([["0"], ["1"], ["2"]]);
  expect(paints).toEqual([
    [1, [true], []],
    [2, [true], []],
  ]);
  close();
});

test("replacement during cancellation owns the newest flight and callback", async () => {
  const { views, submit, sent, replies, close } = fixture(2);
  const received: string[] = [];
  const replace = (text: string) =>
    views[0].run(
      [text],
      ["json"],
      () => true,
      () => received.push(text),
      { document: views[0], positions: [0] }
    );
  let replaceAgain = false;
  replace("a");
  submit(1, ["b"], undefined, () => {
    if (replaceAgain) {
      replaceAgain = false;
      replace("a3");
    }
    return true;
  });
  await Promise.resolve();
  replaceAgain = true;
  replace("a2");
  replies[0]();
  replies[1]();
  replies[2]();
  expect(sent).toEqual([["a"], ["b"], ["a3"]]);
  expect(received).toEqual(["a3"]);
  close();
});

test("a live check can hand the same queued request to a new batch", async () => {
  const { views, submit, sent, replies, paints, close } = fixture(2);
  let resubmit = false;
  submit(0, ["0"]);
  submit(1, ["1"], undefined, () => {
    if (resubmit) {
      resubmit = false;
      submit(1, ["1"]);
    }
    return true;
  });
  await Promise.resolve();
  resubmit = true;
  replies[0]();
  expect(sent).toEqual([["0"], ["1"]]);
  replies[1]();
  expect(paints).toEqual([
    [0, [true], []],
    [1, [true], []],
  ]);
  expect(views[1].needsRetry()).toBe(false);
  close();
});

test("shared parsing handles real JSON and TypeScript across ten batch views", async () => {
  const started: Worker[] = [];
  const closing: Promise<void>[] = [];
  const create = createFenceModules(
    (id) =>
      Promise.resolve(() => {
        const worker = new Worker(
          new URL(
            id === "json"
              ? "./json-fence.worker.ts"
              : "./fence-parser.worker.ts",
            import.meta.url
          )
        );
        started.push(worker);
        closing.push(
          new Promise<void>((resolve) =>
            worker.addEventListener("close", () => resolve(), { once: true })
          )
        );
        return worker;
      }),
    { waitingPerModule: 9 }
  );
  const views = Array.from({ length: 10 }, () => create());
  try {
    await Promise.all(
      views.map(
        (view, i) =>
          new Promise<void>((resolve, reject) => {
            const prefix = " ".repeat(i);
            const inputs = [
              prefix + '{"中文":22}',
              prefix + "const x:number=33;",
            ];
            view.run(
              inputs,
              ["json", "typescript"],
              () => true,
              (rows, waiting) => {
                if (waiting.size) return;
                try {
                  expect(rows.map((row) => row?.[0])).toEqual([i, i]);
                  resolve();
                } catch (e) {
                  reject(e instanceof Error ? e : new Error(String(e)));
                }
              },
              { document: view, positions: [0, 32] }
            );
          })
      )
    );
    expect(started).toHaveLength(2);
  } finally {
    for (const v of views) v.cancel();
    await Promise.all(closing);
  }
});
