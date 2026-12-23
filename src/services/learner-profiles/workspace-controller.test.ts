// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { beforeEach, expect, it, vi } from "vitest";
import {
  changeProfile,
  readProfileRegistry,
  type ProfileRegistry,
} from "@/modules/learner-profiles/profiles";
import { createWorkspaceController, type SwitchBlocker } from "./workspace-controller";
const a = "11111111-1111-4111-8111-111111111111";
const b = "22222222-2222-4222-8222-222222222222";
function registry() {
  return changeProfile(
    changeProfile(readProfileRegistry(null), 0, { type: "create", id: a, name: "甲" }),
    1,
    { type: "create", id: b, name: "乙" },
  );
}
beforeEach(() => localStorage.clear());

it("rejects selection invalidated during the registry read", async () => {
  let resolve!: (value: ProfileRegistry) => void;
  const controller = createWorkspaceController(
    localStorage,
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  const pending = controller.select(a);
  controller.invalidate();
  resolve(registry());
  await expect(pending).rejects.toThrow("状态已变化");
  expect(controller.isStale()).toBe(true);
  expect(controller.current()).toBeNull();
});

it("starts unselected, reads latest registry, then revokes old handles on switch", async () => {
  const read = vi.fn(async () => registry());
  const controller = createWorkspaceController(localStorage, read);
  expect(controller.current()).toBeNull();
  const one = await controller.select(a);
  const cached = one.flashcards.load;
  const two = await controller.select(b);
  expect(controller.current()).toBe(two);
  expect(two.learnerId).toBe(b);
  expect(cached).toThrow("已关闭");
  expect(read).toHaveBeenCalledTimes(2);
  expect(localStorage.length).toBe(0);
});

it.each<SwitchBlocker>(["unsaved-edit", "training", "ai-request"])(
  "blocks %s until every owner releases",
  async (reason) => {
    const controller = createWorkspaceController(localStorage, async () => registry());
    const one = await controller.select(a);
    const release1 = controller.block(reason);
    const release2 = controller.block(reason);
    await expect(controller.select(b)).rejects.toThrow();
    release1();
    release1();
    await expect(controller.select(b)).rejects.toThrow();
    expect(controller.current()).toBe(one);
    release2();
    expect((await controller.select(b)).learnerId).toBe(b);
  },
);

it("checks blockers again after registry read and serializes simultaneous selections", async () => {
  let resolve!: (value: ProfileRegistry) => void;
  const controller = createWorkspaceController(
    localStorage,
    () =>
      new Promise((r) => {
        resolve = r;
      }),
  );
  const selecting = controller.select(a);
  await expect(controller.select(b)).rejects.toThrow("正在切换");
  const release = controller.block("unsaved-edit");
  resolve(registry());
  await expect(selecting).rejects.toThrow("编辑");
  expect(controller.current()).toBeNull();
  expect(controller.isSwitching()).toBe(false);
  release();
});

it("retains current workspace on read failure or archived target", async () => {
  let value = registry();
  const read = vi.fn(async () => value);
  const controller = createWorkspaceController(localStorage, read);
  const one = await controller.select(a);
  value = changeProfile(value, 2, { type: "archive", id: b });
  await expect(controller.select(b)).rejects.toThrow();
  read.mockRejectedValueOnce(new Error("storage denied"));
  await expect(controller.select(b)).rejects.toThrow("storage denied");
  expect(controller.current()).toBe(one);
  expect((await one.schulte.load()).records).toHaveLength(0);
});

it("refuses switching while a workspace promise is pending", async () => {
  const controller = createWorkspaceController(localStorage, async () => registry());
  const one = await controller.select(a);
  const loading = one.schulte.load();
  await expect(controller.select(b)).rejects.toThrow("存储操作");
  await loading;
  expect((await controller.select(b)).learnerId).toBe(b);
});
