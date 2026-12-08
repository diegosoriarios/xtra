import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ApiError,
  type RecordEventInput,
  type XtraClient,
} from "../src/lib/api.js";
import {
  clearQueue,
  flushEvents,
  type KeyValueStorage,
  queueCount,
  queueEvent,
  readQueue,
  sendEvent,
} from "../src/lib/eventQueue.js";

function memoryStorage(): KeyValueStorage {
  const data = new Map<string, string>();
  return {
    getItem: async (key) => data.get(key) ?? null,
    setItem: async (key, value) => {
      data.set(key, value);
    },
    removeItem: async (key) => {
      data.delete(key);
    },
  };
}

function makeClient(handler: (input: RecordEventInput) => Promise<void>): {
  client: XtraClient;
  calls: RecordEventInput[];
} {
  const calls: RecordEventInput[] = [];
  const client = {
    postEvent: async (input: RecordEventInput) => {
      calls.push(input);
      await handler(input);
      return { ok: true };
    },
  } as unknown as XtraClient;
  return { client, calls };
}

const like: RecordEventInput = { itemId: 1, type: "like" };
const save: RecordEventInput = { itemId: 2, type: "save" };

test("queueEvent persists events and reports the count", async () => {
  const storage = memoryStorage();
  assert.equal(await queueCount(storage), 0);
  assert.equal(await queueEvent(like, storage), 1);
  assert.equal(await queueEvent(save, storage), 2);
  assert.equal(await queueCount(storage), 2);
  const queue = await readQueue(storage);
  assert.equal(queue.length, 2);
  assert.equal(queue[0]?.itemId, 1);
  assert.equal(typeof queue[0]?.queuedAt, "number");
});

test("flushEvents sends queued events and clears them", async () => {
  const storage = memoryStorage();
  await queueEvent(like, storage);
  await queueEvent(save, storage);

  const { client, calls } = makeClient(async () => {});
  const result = await flushEvents(client, storage);

  assert.deepEqual(result, { sent: 2, remaining: 0 });
  assert.equal(calls.length, 2);
  assert.equal(await queueCount(storage), 0);
});

test("flushEvents keeps the queue on transient failures", async () => {
  const storage = memoryStorage();
  await queueEvent(like, storage);
  await queueEvent(save, storage);

  const { client, calls } = makeClient(async () => {
    throw new Error("offline");
  });
  const result = await flushEvents(client, storage);

  assert.deepEqual(result, { sent: 0, remaining: 2 });
  assert.equal(calls.length, 1);
  assert.equal(await queueCount(storage), 2);
});

test("flushEvents drops permanent errors and continues", async () => {
  const storage = memoryStorage();
  await queueEvent(like, storage);
  await queueEvent(save, storage);

  let call = 0;
  const { client } = makeClient(async () => {
    call += 1;
    if (call === 1) throw new ApiError("bad request", 400);
  });
  const result = await flushEvents(client, storage);

  assert.deepEqual(result, { sent: 1, remaining: 0 });
  assert.equal(await queueCount(storage), 0);
});

test("sendEvent queues when the request is transiently offline", async () => {
  const storage = memoryStorage();
  const { client, calls } = makeClient(async () => {
    throw new Error("network down");
  });

  await sendEvent(client, like, storage);

  assert.equal(calls.length, 1);
  assert.equal(await queueCount(storage), 1);
});

test("sendEvent rethrows permanent errors", async () => {
  const storage = memoryStorage();
  const { client } = makeClient(async () => {
    throw new ApiError("not found", 404);
  });

  await assert.rejects(() => sendEvent(client, like, storage), ApiError);
  assert.equal(await queueCount(storage), 0);
});

test("clearQueue removes pending events", async () => {
  const storage = memoryStorage();
  await queueEvent(like, storage);
  await clearQueue(storage);
  assert.equal(await queueCount(storage), 0);
});
