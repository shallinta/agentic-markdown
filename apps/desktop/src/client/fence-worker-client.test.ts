import { expect, test } from "bun:test";

import {
  type FenceRequest,
  type Measurement,
  validTexts,
  validFenceLanguages,
} from "./fence-protocol";
import {
  createFenceWorkerClient,
  type FenceWorker,
} from "./fence-worker-client";

class Stub implements FenceWorker {
  onmessage: FenceWorker["onmessage"] = null;
  onerror: FenceWorker["onerror"] = null;
  onmessageerror: FenceWorker["onmessageerror"] = null;
  stopped = false;
  last?: FenceRequest;
  postMessage(request: FenceRequest) {
    this.last = request;
  }
  terminate() {
    this.stopped = true;
  }
}

const one = { blocks: 1, units: 2, spans: 1, failures: 0 };
const numberRow = new Uint16Array([0, 2, 0]);
const reply = (fields: object = {}) =>
  new MessageEvent("message", {
    data: { id: 1, rows: [numberRow], ms: 4, ...fields },
  });

test("only bounded nonempty local text batches are sent", () => {
  const stub = new Stub();
  const client = createFenceWorkerClient(() => stub);
  for (const invalid of [
    [],
    [""],
    ["a".repeat(4097)],
    Array<string>(5).fill("1"),
    ["1".repeat(2048), "2".repeat(2048), "3"],
  ]) {
    client.run(invalid, () => {
      throw new Error("unexpected");
    }, ["javascript"]);
    expect(client.read().state).toBe("失败");
  }
  expect(validTexts([null])).toBe(false);
  expect(validTexts(["a".repeat(4096)])).toBe(true);
  expect(validTexts(["a".repeat(2049), "b".repeat(2047)])).toBe(true);
  expect(validTexts(["1".repeat(2048), "2".repeat(2048)])).toBe(true);
  expect(stub.last).toBeUndefined();
  for (const languages of [
    null,
    undefined,
    [],
    ["ts"],
    ["javascript", "typescript"],
    new Array(1),
    ["__proto__"],
  ])
    expect(validFenceLanguages(languages, 1)).toBe(false);
  client.run(
    ["42"],
    () => {
      throw new Error("mismatch");
    },
    []
  );
  expect(stub.last).toBeUndefined();
  expect(client.read().state).toBe("失败");
});

test("late messages cannot replace a later job, warm client is released when leaving", () => {
  const workers: Stub[] = [];
  const client = createFenceWorkerClient(() => {
    const worker = new Stub();
    workers.push(worker);
    return worker;
  });
  const rows: Measurement[] = [];
  const accept = (data: Measurement) => rows.push(data);
  client.run(["42"], accept, ["javascript"]);
  const late = workers[0].onmessage!;
  const error = workers[0].onmessageerror!;
  client.run(["73"], accept, ["javascript"]);
  expect(workers[0].stopped).toBe(true);
  late(reply());
  error(reply());
  expect(client.read().state).toBe("解析中");
  expect(rows).toEqual([]);
  workers[1].onmessage!(reply({ id: 2 }));
  expect(rows).toEqual([one]);
  client.run(["42", "abc"], accept, ["typescript", "javascript"]);
  expect(workers.length).toBe(2);
  workers[1].onmessage!(reply({ id: 3, rows: [numberRow, null] }));
  expect(rows[1]).toEqual({ ...one, failures: 1 });
  client.cancel(true);
  expect(workers[1].stopped).toBe(true);
  expect(client.read()).toEqual({ state: "空闲", ms: 0, live: false });
});

test("invalid replies, worker errors, startup and send failures fail closed", () => {
  for (const patch of [
    { id: 2 },
    { ms: NaN },
    { rows: [] },
    { rows: [new Uint16Array([0, 3, 0])] },
    { rows: [new Uint16Array([0, 2, 500])] },
    { spans: 3 },
    { units: 1 },
    { blocks: 2 },
    { failures: -1 },
    { units: 1.2 },
  ]) {
    const stub = new Stub();
    const client = createFenceWorkerClient(() => stub);
    client.run(
      ["42"],
      () => {
        throw new Error("unexpected");
      },
      ["javascript"]
    );
    stub.onmessage!(reply(patch));
    expect(client.read().state).toBe("失败");
    expect(stub.stopped).toBe(true);
  }
  for (const stage of ["start", "send", "error", "message"]) {
    const stub = new Stub();
    const fail = () => {
      throw new Error("failed");
    };
    if (stage === "send") stub.postMessage = fail;
    const client = createFenceWorkerClient(
      stage === "start" ? fail : () => stub
    );
    client.run(["42"], fail, ["javascript"]);
    if (stage === "error") stub.onerror!({} as ErrorEvent);
    if (stage === "message") stub.onmessageerror!(reply());
    expect(client.read().state).toBe("失败");
    expect(client.read().live).toBe(false);
  }
});

test("timeout stops a stuck worker and the next request can retry", async () => {
  let stub = new Stub();
  const client = createFenceWorkerClient(() => stub, 5);
  let count = 0;
  client.run(["42"], () => count++, ["javascript"]);
  const late = stub.onmessage!;
  await Bun.sleep(25);
  expect(stub.stopped).toBe(true);
  late(reply());
  expect(count).toBe(0);
  stub = new Stub();
  client.run(["42"], () => count++, ["javascript"]);
  stub.onmessage!(reply({ id: 2 }));
  expect(count).toBe(1);
  client.cancel(true);
});
