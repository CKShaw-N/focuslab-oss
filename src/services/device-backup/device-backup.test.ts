// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { IDBFactory } from "fake-indexeddb";
import { beforeEach, describe, expect, it } from "vitest";

import {
  createDeviceBackup,
  decodeValue,
  encodeValue,
  parseDeviceBackup,
  restoreDeviceBackup,
  summarizeDeviceBackup,
} from "./device-backup";

function openWith(
  factory: IDBFactory,
  name: string,
  setup: (database: IDBDatabase) => void,
): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = factory.open(name, 1);
    request.onupgradeneeded = () => setup(request.result);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function write(database: IDBDatabase, store: string, value: unknown, key?: IDBValidKey) {
  await new Promise<void>((resolve, reject) => {
    const transaction = database.transaction(store, "readwrite");
    transaction.objectStore(store).put(value, key);
    transaction.oncomplete = () => resolve();
    transaction.onerror = () => reject(transaction.error);
  });
}

async function readAll(factory: IDBFactory, name: string, store: string) {
  const database = await new Promise<IDBDatabase>((resolve, reject) => {
    const request = factory.open(name);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  const values = await new Promise<unknown[]>((resolve, reject) => {
    const request = database.transaction(store).objectStore(store).getAll();
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
  database.close();
  return values;
}

describe("device backup values", () => {
  it("round-trips dates, bytes and tag-like keys", async () => {
    const value = {
      at: new Date("2026-12-21T10:00:00Z"),
      bytes: new Uint8Array([1, 2, 3]).buffer,
      $weird: "kept",
      list: [1, "two", null],
    };
    const decoded = decodeValue(
      JSON.parse(JSON.stringify(await encodeValue(value))),
    ) as typeof value;
    expect(decoded.at).toEqual(value.at);
    expect([...new Uint8Array(decoded.bytes)]).toEqual([1, 2, 3]);
    expect(decoded.$weird).toBe("kept");
    expect(decoded.list).toEqual([1, "two", null]);
  });
});

describe("device backup pictures", () => {
  it("keeps a picture's bytes and type", async () => {
    const encoded = await encodeValue(new Blob([new Uint8Array([7, 8, 9])], { type: "image/png" }));
    const blob = decodeValue(JSON.parse(JSON.stringify(encoded))) as Blob;
    expect(blob.type).toBe("image/png");
    expect(blob.size).toBe(3);
  });
});

describe("device backup", () => {
  let factory: IDBFactory;
  beforeEach(() => {
    factory = new IDBFactory();
    localStorage.clear();
  });

  it("saves FocusLab records and restores them on a fresh device", async () => {
    localStorage.setItem("focuslab.schulte-grid.v1", '{"rounds":3}');
    localStorage.setItem("focuslab.ai-connections.v1", "left out");
    localStorage.setItem("other-site", "left out");
    const notebook = await openWith(factory, "focuslab.notebook", (database) => {
      database.createObjectStore("notes", { keyPath: "id" }).createIndex("byTitle", "title");
    });
    await write(notebook, "notes", { id: "n1", title: "恐龙", savedAt: new Date(0) });
    notebook.close();
    const ai = await openWith(factory, "focuslab.ai-learning", (database) =>
      database.createObjectStore("drafts"),
    );
    await write(ai, "drafts", "secret chat", "k");
    ai.close();

    const backup = parseDeviceBackup(
      JSON.stringify(await createDeviceBackup({ storage: localStorage, indexedDB: factory })),
    );
    expect(Object.keys(backup.localStorage)).toEqual(["focuslab.schulte-grid.v1"]);
    expect(backup.databases.map((database) => database.name)).toEqual(["focuslab.notebook"]);
    expect(summarizeDeviceBackup(backup)).toMatchObject({ settings: 1, databases: 1, records: 1 });

    const fresh = new IDBFactory();
    localStorage.clear();
    localStorage.setItem("focuslab.flashcards.v1", "will be replaced");
    await restoreDeviceBackup(backup, { storage: localStorage, indexedDB: fresh });

    expect(localStorage.getItem("focuslab.schulte-grid.v1")).toBe('{"rounds":3}');
    expect(localStorage.getItem("focuslab.flashcards.v1")).toBeNull();
    expect(await readAll(fresh, "focuslab.notebook", "notes")).toEqual([
      { id: "n1", title: "恐龙", savedAt: new Date(0) },
    ]);
  });

  it("replaces existing records in a database that already exists", async () => {
    const database = await openWith(factory, "focuslab.pomodoro", (db) =>
      db.createObjectStore("state"),
    );
    await write(database, "state", { phase: "focus" }, "current");
    database.close();
    const backup = await createDeviceBackup({ storage: localStorage, indexedDB: factory });

    const again = await openWith(factory, "focuslab.pomodoro", () => undefined);
    await write(again, "state", { phase: "break" }, "current");
    await write(again, "state", { phase: "extra" }, "other");
    again.close();

    await restoreDeviceBackup(backup, { storage: localStorage, indexedDB: factory });
    expect(await readAll(factory, "focuslab.pomodoro", "state")).toEqual([{ phase: "focus" }]);
  });

  it("refuses other files without touching anything", () => {
    expect(() => parseDeviceBackup("not json")).toThrow("不是 FocusLab 的整机备份");
    expect(() => parseDeviceBackup('{"format":"other"}')).toThrow("不是 FocusLab 的整机备份");
    expect(() =>
      parseDeviceBackup(
        JSON.stringify({
          format: "focuslab-device-backup",
          version: 1,
          createdAt: "x",
          localStorage: { "someone-else": "1" },
          databases: [],
        }),
      ),
    ).toThrow("已损坏");
  });
});
