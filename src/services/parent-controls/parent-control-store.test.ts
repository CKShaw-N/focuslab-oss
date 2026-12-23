// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { createDefaultParentControlSnapshot } from "@/permissions";

import { getServerParentControlStore, MemoryParentControlStore } from "./parent-control-store";

describe("MemoryParentControlStore", () => {
  it("validates every saved snapshot and returns defensive copies", async () => {
    const store = new MemoryParentControlStore();
    const first = await store.load();
    const saved = await store.save({
      ...first,
      child: { ...first.child, name: "安安" },
      updatedAt: "2026-07-16T01:00:00.000Z",
    });

    expect(saved.child.name).toBe("安安");
    expect(await store.load()).not.toBe(saved);
    await expect(store.save({ ...saved, schemaVersion: 2 })).rejects.toThrow();
  });

  it("does not expose module installation or deletion operations to parents", () => {
    const store = new MemoryParentControlStore(createDefaultParentControlSnapshot());
    expect("uninstall" in store).toBe(false);
    expect("delete" in store).toBe(false);
  });

  it("reuses one server store across route bundles", () => {
    expect(getServerParentControlStore()).toBe(getServerParentControlStore());
  });
});
