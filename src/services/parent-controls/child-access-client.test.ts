// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createDefaultParentControlSnapshot } from "@/permissions";

import { CHILD_ACCESS_CACHE_KEY, loadChildAccessSnapshot } from "./child-access-client";

describe("loadChildAccessSnapshot", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.unstubAllGlobals());

  it("remembers the server's answer and reuses it when offline", async () => {
    const snapshot = createDefaultParentControlSnapshot();
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(JSON.stringify(snapshot))));
    await expect(loadChildAccessSnapshot()).resolves.toEqual(snapshot);
    expect(localStorage.getItem(CHILD_ACCESS_CACHE_KEY)).not.toBeNull();

    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(loadChildAccessSnapshot()).resolves.toEqual(snapshot);
  });

  it("explains the problem when offline with nothing remembered", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(loadChildAccessSnapshot()).rejects.toThrow("网络连接不稳定");
  });

  it("does not fall back when the server refuses", async () => {
    localStorage.setItem(
      CHILD_ACCESS_CACHE_KEY,
      JSON.stringify(createDefaultParentControlSnapshot()),
    );
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("no", { status: 500 })));
    await expect(loadChildAccessSnapshot()).rejects.toThrow("无法读取儿童训练权限");
  });

  it("ignores a damaged remembered copy", async () => {
    localStorage.setItem(CHILD_ACCESS_CACHE_KEY, "{broken");
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new TypeError("Failed to fetch")));
    await expect(loadChildAccessSnapshot()).rejects.toThrow("网络连接不稳定");
  });
});
