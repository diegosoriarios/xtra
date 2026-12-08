import { ApiError, type RecordEventInput, type XtraClient } from "./api";

export const QUEUE_KEY = "xtra.eventQueue";

export interface KeyValueStorage {
  getItem(key: string): Promise<string | null>;
  setItem(key: string, value: string): Promise<void>;
  removeItem(key: string): Promise<void>;
}

export interface QueuedEvent extends RecordEventInput {
  queuedAt: number;
}

let defaultStoragePromise: Promise<KeyValueStorage> | null = null;

function defaultStorage(): Promise<KeyValueStorage> {
  if (!defaultStoragePromise) {
    defaultStoragePromise = import(
      "@react-native-async-storage/async-storage"
    ).then((module) => module.default);
  }
  return defaultStoragePromise;
}

async function resolveStorage(
  storage?: KeyValueStorage,
): Promise<KeyValueStorage> {
  return storage ?? defaultStorage();
}

let chain: Promise<unknown> = Promise.resolve();

function serialize<T>(task: () => Promise<T>): Promise<T> {
  const result = chain.then(task, task);
  chain = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}

function isQueuedEvent(value: unknown): value is QueuedEvent {
  if (!value || typeof value !== "object") return false;
  const record = value as Record<string, unknown>;
  return typeof record.itemId === "number" && typeof record.type === "string";
}

function isPermanent(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.status === 400 || error.status === 404 || error.status === 422)
  );
}

function isTransient(error: unknown): boolean {
  return !isPermanent(error);
}

async function writeQueue(
  storage: KeyValueStorage,
  events: QueuedEvent[],
): Promise<void> {
  if (events.length === 0) {
    await storage.removeItem(QUEUE_KEY);
    return;
  }
  await storage.setItem(QUEUE_KEY, JSON.stringify(events));
}

export async function readQueue(
  storage?: KeyValueStorage,
): Promise<QueuedEvent[]> {
  const store = await resolveStorage(storage);
  const raw = await store.getItem(QUEUE_KEY);
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw) as unknown;
    return Array.isArray(parsed) ? parsed.filter(isQueuedEvent) : [];
  } catch {
    return [];
  }
}

export async function queueCount(storage?: KeyValueStorage): Promise<number> {
  return (await readQueue(storage)).length;
}

export async function queueEvent(
  input: RecordEventInput,
  storage?: KeyValueStorage,
): Promise<number> {
  return serialize(async () => {
    const store = await resolveStorage(storage);
    const events = await readQueue(store);
    events.push({ ...input, queuedAt: Date.now() });
    await writeQueue(store, events);
    return events.length;
  });
}

export async function sendEvent(
  client: XtraClient,
  input: RecordEventInput,
  storage?: KeyValueStorage,
): Promise<void> {
  try {
    await client.postEvent(input);
  } catch (error) {
    if (isTransient(error)) {
      await queueEvent(input, storage);
      return;
    }
    throw error;
  }
}

export async function flushEvents(
  client: XtraClient,
  storage?: KeyValueStorage,
): Promise<{ sent: number; remaining: number }> {
  return serialize(async () => {
    const store = await resolveStorage(storage);
    const events = await readQueue(store);
    if (events.length === 0) return { sent: 0, remaining: 0 };

    const remaining: QueuedEvent[] = [];
    let sent = 0;
    let blocked = false;

    for (const event of events) {
      if (blocked) {
        remaining.push(event);
        continue;
      }
      try {
        await client.postEvent({
          itemId: event.itemId,
          type: event.type,
          value: event.value,
        });
        sent += 1;
      } catch (error) {
        if (isPermanent(error)) continue;
        remaining.push(event);
        blocked = true;
      }
    }

    await writeQueue(store, remaining);
    return { sent, remaining: remaining.length };
  });
}

export async function clearQueue(storage?: KeyValueStorage): Promise<void> {
  const store = await resolveStorage(storage);
  await store.removeItem(QUEUE_KEY);
}
