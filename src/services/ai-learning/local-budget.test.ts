// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

// @vitest-environment node
import { mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import { withLocalAiBudget } from "./local-budget";
const directories: string[] = [];
async function directory() {
  const path = await mkdtemp(join(tmpdir(), "focuslab-ai-test-"));
  directories.push(path);
  return path;
}
afterEach(async () => {
  for (const path of directories.splice(0)) await rm(path, { recursive: true, force: true });
});
describe("persistent local generation budget", () => {
  it("persists failed attempts and stops at 20", async () => {
    const path = await directory();
    const action = vi.fn().mockRejectedValue(new Error("failure"));
    const now = new Date("2026-09-28T12:00:00Z");
    for (let index = 0; index < 20; index++)
      await expect(withLocalAiBudget(path, action, now)).rejects.toThrow();
    await expect(withLocalAiBudget(path, action, now)).rejects.toThrow("20");
    expect(action).toHaveBeenCalledTimes(20);
    expect(JSON.parse(await readFile(join(path, "budget.json"), "utf8")).attempts).toBe(20);
  });
  it("rejects a second process while the first request holds the lock", async () => {
    const path = await directory();
    let release!: () => void;
    let started!: () => void;
    const began = new Promise<void>((resolve) => {
      started = resolve;
    });
    const first = withLocalAiBudget(path, () => {
      started();
      return new Promise<void>((resolve) => {
        release = resolve;
      });
    });
    await began;
    try {
      await expect(withLocalAiBudget(path, async () => 1)).rejects.toThrow("调用锁");
    } finally {
      release();
      await first;
    }
    await expect(withLocalAiBudget(path, async () => 2)).resolves.toBe(2);
  });
  it("fails closed on corrupt counters and backwards clocks", async () => {
    const path = await directory();
    const action = vi.fn();
    await writeFile(join(path, "budget.json"), "bad");
    await expect(withLocalAiBudget(path, action)).rejects.toThrow("计数不可用");
    await writeFile(join(path, "budget.json"), JSON.stringify({ day: "2099-01-01", attempts: 1 }));
    await expect(withLocalAiBudget(path, action)).rejects.toThrow("计数不可用");
    expect(action).not.toHaveBeenCalled();
  });
});
