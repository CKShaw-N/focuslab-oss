// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { beforeEach, describe, expect, it } from "vitest";

import {
  LocalStorageNumberCodeRepository,
  NUMBER_CODE_REPOSITORY_STORAGE_KEY,
} from "./local-storage-number-code-repository";

const customCode = {
  number: 7,
  chinese: "彩虹",
  english: "rainbow",
  imageSource: "emoji:🌈",
  action: "跨过天空",
  story: "一道彩虹跨过天空。",
};

function createRepository() {
  return new LocalStorageNumberCodeRepository({
    storage: localStorage,
    now: () => new Date("2026-07-16T02:00:00.000Z"),
  });
}

describe("LocalStorageNumberCodeRepository", () => {
  beforeEach(() => localStorage.clear());

  it("loads 100 defaults and restores a customized number", async () => {
    const repository = createRepository();
    expect((await repository.load()).codes).toHaveLength(100);
    expect((await repository.saveOverride(customCode)).codes[7]).toMatchObject({
      chinese: "彩虹",
      source: "custom",
    });
    const restored = await repository.restoreDefault(7);
    expect(restored.codes[7]).toMatchObject({ source: "system" });
    expect(restored.overrides).toHaveLength(0);
  });

  it("restores every custom code without changing system defaults", async () => {
    const repository = createRepository();
    await repository.saveOverride(customCode);
    await repository.saveOverride({ ...customCode, number: 8, chinese: "星星" });
    const restored = await repository.restoreAllDefaults();
    expect(restored.overrides).toHaveLength(0);
    expect(restored.codes.every((code) => code.source === "system")).toBe(true);
  });

  it("exports and merges validated custom overrides", async () => {
    const repository = createRepository();
    await repository.saveOverride(customCode);
    const exported = await repository.exportJson();
    const importedRepository = new LocalStorageNumberCodeRepository({
      storage: sessionStorage,
      now: () => new Date("2026-07-16T02:00:00.000Z"),
    });
    const imported = await importedRepository.importJson(exported);
    expect(imported.codes[7]).toMatchObject({ chinese: "彩虹", source: "custom" });
  });

  it("rejects unsafe imports and preserves corrupted storage", async () => {
    const repository = createRepository();
    await expect(
      repository.importJson(
        JSON.stringify({
          schemaVersion: 1,
          exportedAt: "2026-07-16T02:00:00.000Z",
          overrides: [{ ...customCode, imageSource: "http://unsafe.test/code.png" }],
        }),
      ),
    ).rejects.toThrow();

    localStorage.setItem(NUMBER_CODE_REPOSITORY_STORAGE_KEY, "not-json");
    await expect(repository.load()).rejects.toThrow();
    await expect(repository.restoreAllDefaults()).rejects.toThrow();
    await expect(repository.saveOverride(customCode)).rejects.toThrow();
    expect(localStorage.getItem(NUMBER_CODE_REPOSITORY_STORAGE_KEY)).toBe("not-json");
  });
});
