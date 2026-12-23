// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

/**
 * One file with every FocusLab learning record kept in this browser: local settings and
 * scores (localStorage) and the on-device databases (IndexedDB: notebook, tasks, Pomodoro,
 * number pictures, learner profiles…). Restoring replaces what is on this device.
 *
 * AI connection settings and chats are left out on purpose: they may hold service
 * addresses and are not learning records.
 */

export const DEVICE_BACKUP_FORMAT = "focuslab-device-backup";
export const DEVICE_BACKUP_VERSION = 1;
export const DEVICE_BACKUP_MAX_BYTES = 200 * 1024 * 1024;

const PREFIX = "focuslab.";
const EXCLUDED_KEYS = new Set(["focuslab.ai-connections.v1", "focuslab.child-access.last"]);
const EXCLUDED_DATABASES = new Set(["focuslab.ai-learning"]);

type Encoded = null | boolean | number | string | Encoded[] | { readonly [key: string]: Encoded };

interface BackupIndex {
  readonly name: string;
  readonly keyPath: string | string[];
  readonly unique: boolean;
  readonly multiEntry: boolean;
}

interface BackupStore {
  readonly name: string;
  readonly keyPath: string | string[] | null;
  readonly autoIncrement: boolean;
  readonly indexes: readonly BackupIndex[];
  readonly records: readonly { readonly key: Encoded; readonly value: Encoded }[];
}

interface BackupDatabase {
  readonly name: string;
  readonly version: number;
  readonly stores: readonly BackupStore[];
}

export interface DeviceBackup {
  readonly format: typeof DEVICE_BACKUP_FORMAT;
  readonly version: typeof DEVICE_BACKUP_VERSION;
  readonly createdAt: string;
  readonly localStorage: Readonly<Record<string, string>>;
  readonly databases: readonly BackupDatabase[];
}

export interface DeviceBackupSummary {
  readonly createdAt: string;
  readonly settings: number;
  readonly databases: number;
  readonly records: number;
}

const isIncluded = (name: string, excluded: ReadonlySet<string>) =>
  name.startsWith(PREFIX) && !excluded.has(name);

// ---- values ---------------------------------------------------------------

function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  return btoa(binary);
}

function base64ToBytes(base64: string): Uint8Array<ArrayBuffer> {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let index = 0; index < binary.length; index += 1) bytes[index] = binary.charCodeAt(index);
  return bytes;
}

async function blobBytes(blob: Blob): Promise<Uint8Array> {
  if (typeof blob.arrayBuffer === "function") return new Uint8Array(await blob.arrayBuffer());
  return new Uint8Array(
    await new Promise<ArrayBuffer>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as ArrayBuffer);
      reader.onerror = () => reject(reader.error);
      reader.readAsArrayBuffer(blob);
    }),
  );
}

/** Turns an IndexedDB value into plain JSON, tagging the types JSON can't hold. */
export async function encodeValue(value: unknown): Promise<Encoded> {
  if (value === null || value === undefined) return value === null ? null : { $undefined: true };
  if (typeof value === "boolean" || typeof value === "string") return value;
  if (typeof value === "number") return Number.isFinite(value) ? value : { $number: String(value) };
  if (value instanceof Date) return { $date: value.toISOString() };
  if (typeof Blob !== "undefined" && value instanceof Blob) {
    return { $blob: { type: value.type, data: bytesToBase64(await blobBytes(value)) } };
  }
  if (value instanceof ArrayBuffer) return { $bytes: bytesToBase64(new Uint8Array(value)) };
  if (ArrayBuffer.isView(value)) {
    return {
      $bytes: bytesToBase64(new Uint8Array(value.buffer, value.byteOffset, value.byteLength)),
    };
  }
  if (Array.isArray(value)) return Promise.all(value.map(encodeValue));
  if (value instanceof Map) {
    return {
      $map: await Promise.all(
        [...value].map(async ([k, v]) => [await encodeValue(k), await encodeValue(v)]),
      ),
    };
  }
  if (value instanceof Set) return { $set: await Promise.all([...value].map(encodeValue)) };
  if (typeof value === "object") {
    const entries = await Promise.all(
      Object.entries(value).map(async ([key, entry]) => [key, await encodeValue(entry)] as const),
    );
    const object = Object.fromEntries(entries);
    // Keep a real key named like a tag from being read back as one.
    return Object.keys(object).some((key) => key.startsWith("$")) ? { $object: object } : object;
  }
  throw new Error("备份里有无法保存的数据类型");
}

export function decodeValue(value: Encoded): unknown {
  if (value === null || typeof value !== "object") return value;
  if (Array.isArray(value)) return value.map(decodeValue);
  const keys = Object.keys(value);
  if (keys.length === 1) {
    const [tag] = keys as [string];
    const inner = value[tag] as Encoded;
    switch (tag) {
      case "$undefined":
        return undefined;
      case "$number":
        return Number(inner);
      case "$date":
        return new Date(inner as string);
      case "$blob": {
        const blob = inner as { type: string; data: string };
        return new Blob([base64ToBytes(blob.data)], { type: blob.type });
      }
      case "$bytes":
        return base64ToBytes(inner as string).buffer;
      case "$map":
        return new Map(
          (inner as Encoded[][]).map(([k, v]) => [decodeValue(k ?? null), decodeValue(v ?? null)]),
        );
      case "$set":
        return new Set((inner as Encoded[]).map(decodeValue));
      case "$object":
        return Object.fromEntries(
          Object.entries(inner as Record<string, Encoded>).map(([k, v]) => [k, decodeValue(v)]),
        );
      default:
    }
  }
  return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, decodeValue(v)]));
}

// ---- IndexedDB ------------------------------------------------------------

const promised = <T>(request: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

const finished = (transaction: IDBTransaction) =>
  new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error ?? new Error("保存被中断"));
  });

async function listDatabases(factory: IDBFactory): Promise<{ name: string; version: number }[]> {
  if (typeof factory.databases !== "function") {
    throw new Error("这个浏览器不支持整机备份，请先更新浏览器，或在各训练里单独备份");
  }
  return (await factory.databases())
    .filter((info): info is { name: string; version: number } => Boolean(info.name))
    .filter((info) => isIncluded(info.name, EXCLUDED_DATABASES));
}

function openDatabase(
  factory: IDBFactory,
  name: string,
  version?: number,
  upgrade?: (database: IDBDatabase, transaction: IDBTransaction) => void,
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = version === undefined ? factory.open(name) : factory.open(name, version);
    request.onupgradeneeded = () => upgrade?.(request.result, request.transaction!);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
    request.onblocked = () => reject(new Error("请先关闭其他打开 FocusLab 的标签页，再试一次"));
  });
}

async function exportDatabase(factory: IDBFactory, name: string): Promise<BackupDatabase> {
  const database = await openDatabase(factory, name);
  try {
    const storeNames = [...database.objectStoreNames];
    if (storeNames.length === 0) return { name, version: database.version, stores: [] };
    const transaction = database.transaction(storeNames, "readonly");
    const raw = await Promise.all(
      storeNames.map(async (storeName) => {
        const store = transaction.objectStore(storeName);
        const [keys, values] = await Promise.all([
          promised(store.getAllKeys()),
          promised(store.getAll()),
        ]);
        return { store, keys, values };
      }),
    );
    const stores = await Promise.all(
      raw.map(async ({ store, keys, values }) => ({
        name: store.name,
        keyPath: store.keyPath,
        autoIncrement: store.autoIncrement,
        indexes: [...store.indexNames].map((indexName) => {
          const index = store.index(indexName);
          return {
            name: index.name,
            keyPath: index.keyPath,
            unique: index.unique,
            multiEntry: index.multiEntry,
          };
        }),
        records: await Promise.all(
          keys.map(async (key, position) => ({
            key: await encodeValue(key),
            value: await encodeValue(values[position]),
          })),
        ),
      })),
    );
    return { name, version: database.version, stores };
  } finally {
    database.close();
  }
}

async function restoreDatabase(factory: IDBFactory, backup: BackupDatabase): Promise<void> {
  const existing = (await factory.databases?.())?.find((info) => info.name === backup.name);
  const probe = await openDatabase(factory, backup.name);
  const missing = backup.stores.some((store) => !probe.objectStoreNames.contains(store.name));
  const currentVersion = Math.max(probe.version, existing?.version ?? 0);
  probe.close();
  const version = missing
    ? Math.max(currentVersion + 1, backup.version)
    : Math.max(currentVersion, backup.version);

  const database = await openDatabase(factory, backup.name, version, (upgrading, transaction) => {
    for (const store of backup.stores) {
      const target = upgrading.objectStoreNames.contains(store.name)
        ? transaction.objectStore(store.name)
        : upgrading.createObjectStore(store.name, {
            keyPath: store.keyPath,
            autoIncrement: store.autoIncrement,
          });
      for (const index of store.indexes) {
        if (!target.indexNames.contains(index.name)) {
          target.createIndex(index.name, index.keyPath, {
            unique: index.unique,
            multiEntry: index.multiEntry,
          });
        }
      }
    }
  });
  try {
    const names = backup.stores.map((store) => store.name);
    if (names.length === 0) return;
    const transaction = database.transaction(names, "readwrite");
    const done = finished(transaction);
    for (const store of backup.stores) {
      const target = transaction.objectStore(store.name);
      target.clear();
      for (const record of store.records) {
        const value = decodeValue(record.value);
        if (target.keyPath === null) target.put(value, decodeValue(record.key) as IDBValidKey);
        else target.put(value);
      }
    }
    await done;
  } finally {
    database.close();
  }
}

// ---- public API -----------------------------------------------------------

export interface BackupEnvironment {
  readonly storage: Storage;
  readonly indexedDB: IDBFactory;
  readonly now?: () => Date;
}

export async function createDeviceBackup({
  indexedDB: factory,
  now = () => new Date(),
  storage,
}: BackupEnvironment): Promise<DeviceBackup> {
  const local: Record<string, string> = {};
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (key && isIncluded(key, EXCLUDED_KEYS)) local[key] = storage.getItem(key) ?? "";
  }
  const databases = [];
  for (const info of await listDatabases(factory)) {
    databases.push(await exportDatabase(factory, info.name));
  }
  return {
    format: DEVICE_BACKUP_FORMAT,
    version: DEVICE_BACKUP_VERSION,
    createdAt: now().toISOString(),
    localStorage: local,
    databases,
  };
}

export function summarizeDeviceBackup(backup: DeviceBackup): DeviceBackupSummary {
  return {
    createdAt: backup.createdAt,
    settings: Object.keys(backup.localStorage).length,
    databases: backup.databases.length,
    records: backup.databases.reduce(
      (sum, database) =>
        sum + database.stores.reduce((count, store) => count + store.records.length, 0),
      0,
    ),
  };
}

/** Checks a file someone picked before anything on the device is touched. */
export function parseDeviceBackup(text: string): DeviceBackup {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("这个文件不是 FocusLab 的整机备份");
  }
  const backup = data as Partial<DeviceBackup> | null;
  if (!backup || backup.format !== DEVICE_BACKUP_FORMAT) {
    throw new Error("这个文件不是 FocusLab 的整机备份");
  }
  if (backup.version !== DEVICE_BACKUP_VERSION) {
    throw new Error("这个备份来自更新的版本，请先更新 FocusLab");
  }
  const local = backup.localStorage;
  const validLocal =
    local !== null &&
    typeof local === "object" &&
    Object.entries(local).every(
      ([key, value]) => isIncluded(key, EXCLUDED_KEYS) && typeof value === "string",
    );
  const validDatabases =
    Array.isArray(backup.databases) &&
    backup.databases.every(
      (database) =>
        typeof database?.name === "string" &&
        isIncluded(database.name, EXCLUDED_DATABASES) &&
        Number.isInteger(database.version) &&
        database.version > 0 &&
        Array.isArray(database.stores) &&
        database.stores.every(
          (store: Partial<BackupStore> | null) =>
            typeof store?.name === "string" &&
            Array.isArray(store.records) &&
            Array.isArray(store.indexes),
        ),
    );
  if (!validLocal || !validDatabases || typeof backup.createdAt !== "string") {
    throw new Error("备份文件不完整或已损坏，没有做任何改动");
  }
  return backup as DeviceBackup;
}

/** Replaces this device's FocusLab records with the backup. */
export async function restoreDeviceBackup(
  backup: DeviceBackup,
  { indexedDB: factory, storage }: BackupEnvironment,
): Promise<void> {
  // Databases first: if one fails, the small settings stay as they were.
  for (const database of backup.databases) await restoreDatabase(factory, database);
  const current: string[] = [];
  for (let index = 0; index < storage.length; index += 1) {
    const key = storage.key(index);
    if (key && isIncluded(key, EXCLUDED_KEYS)) current.push(key);
  }
  for (const key of current) storage.removeItem(key);
  for (const [key, value] of Object.entries(backup.localStorage)) storage.setItem(key, value);
}

export function deviceBackupFileName(createdAt: Date): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `focuslab-全部学习记录-${createdAt.getFullYear()}${pad(createdAt.getMonth() + 1)}${pad(createdAt.getDate())}.json`;
}
