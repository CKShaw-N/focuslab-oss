// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it, vi } from "vitest";
import {
  CONNECTION_PROFILES_KEY,
  deleteConnectionProfile,
  loadConnectionProfiles,
  saveConnectionProfile,
} from "./connection-profiles";
const settings = {
  name: "本地模型",
  endpoint: "http://localhost:11434",
  model: "test",
  protocol: "ollama",
};
function store(initial: string | null = null) {
  let raw = initial;
  return {
    getItem: vi.fn<(key: string) => string | null>(() => raw),
    setItem: vi.fn((_key: string, value: string) => {
      raw = value;
    }),
  };
}
describe("saved AI connections", () => {
  it("round trips settings and rejects credential fields and unsafe addresses", () => {
    const storage = store();
    const saved = saveConnectionProfile(storage, settings, "http:");
    expect(loadConnectionProfiles(storage)).toEqual(saved);
    expect(Object.keys(saved[0]!)).toEqual(["name", "endpoint", "model", "protocol", "id"]);
    expect(() => saveConnectionProfile(storage, { ...settings, key: "secret" }, "http:")).toThrow();
    expect(() =>
      saveConnectionProfile(
        storage,
        { ...settings, endpoint: "https://host.test?key=secret" },
        "https:",
      ),
    ).toThrow();
    expect(() => saveConnectionProfile(storage, settings, "https:")).toThrow();
    expect(storage.setItem).toHaveBeenCalledTimes(1);
  });
  it("preserves damaged and future-version storage", () => {
    for (const raw of ["broken", JSON.stringify({ version: 99, profiles: [] })]) {
      const storage = store(raw);
      expect(() => loadConnectionProfiles(storage)).toThrow();
      expect(() => saveConnectionProfile(storage, settings, "http:")).toThrow();
      expect(storage.setItem).not.toHaveBeenCalled();
      expect(storage.getItem(CONNECTION_PROFILES_KEY)).toBe(raw);
    }
  });
  it("rejects duplicate names and capacity overflow without overwriting", () => {
    const storage = store();
    for (let i = 0; i < 20; i++)
      saveConnectionProfile(storage, { ...settings, name: `连接${i}` }, "http:");
    const raw = storage.getItem(CONNECTION_PROFILES_KEY);
    expect(() => saveConnectionProfile(storage, { ...settings, name: "连接0" }, "http:")).toThrow();
    expect(() => saveConnectionProfile(storage, settings, "http:")).toThrow();
    expect(storage.getItem(CONNECTION_PROFILES_KEY)).toBe(raw);
  });
  it("checks stale deletion and concurrent changes and surfaces write failures", () => {
    const storage = store();
    const [profile] = saveConnectionProfile(storage, settings, "http:");
    expect(() => deleteConnectionProfile(storage, { ...profile!, model: "changed" })).toThrow();
    expect(deleteConnectionProfile(storage, profile!)).toEqual([]);
    storage.getItem.mockReturnValueOnce(null).mockReturnValueOnce('{"version":1,"profiles":[]}');
    expect(() => saveConnectionProfile(storage, settings, "http:")).toThrow("变化");
    storage.setItem.mockImplementationOnce(() => {
      throw new Error("quota");
    });
    expect(() => saveConnectionProfile(storage, settings, "http:")).toThrow("quota");
    expect(loadConnectionProfiles(storage)).toEqual([]);
  });
});
