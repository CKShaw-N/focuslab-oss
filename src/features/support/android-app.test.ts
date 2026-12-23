// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { ANDROID_APP_SESSION_KEY, detectAndroidApp } from "./android-app";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
}

describe("detectAndroidApp", () => {
  it("is false in an ordinary browser", () => {
    expect(detectAndroidApp({ search: "" }, "https://www.google.com/", memoryStorage())).toBe(
      false,
    );
  });

  it("recognises the app's first page by its referrer and remembers it for the session", () => {
    const storage = memoryStorage();
    expect(
      detectAndroidApp({ search: "" }, "android-app://io.github.ckshawn.focuslab/", storage),
    ).toBe(true);
    expect(storage.getItem(ANDROID_APP_SESSION_KEY)).toBe("1");
    // Later pages in the same app session no longer carry the referrer.
    expect(detectAndroidApp({ search: "" }, "", storage)).toBe(true);
  });

  it("recognises the start address of newer app builds", () => {
    expect(detectAndroidApp({ search: "?source=android-app" }, "", memoryStorage())).toBe(true);
  });

  it("still answers when storage is unavailable", () => {
    expect(detectAndroidApp({ search: "?source=android-app" }, "", null)).toBe(true);
    expect(detectAndroidApp({ search: "" }, "", null)).toBe(false);
  });
});
