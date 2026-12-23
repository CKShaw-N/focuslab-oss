// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { ProfileRegistry } from "@/modules/learner-profiles/profiles";
import { loadProfiles } from "./store";
import { createLearnerWorkspace } from "./workspace";

export type LearnerWorkspace = ReturnType<typeof createLearnerWorkspace>;
export type SwitchBlocker = "unsaved-edit" | "training" | "ai-request";
const reasons: Record<SwitchBlocker, string> = {
  "unsaved-edit": "请先保存或明确放弃当前编辑",
  training: "请先结束当前训练",
  "ai-request": "请先停止或等待 AI 请求结束",
};

/** Tab-local coordinator. Selection is deliberately not persisted or broadcast yet. */
export function createWorkspaceController(
  storage: Storage,
  readRegistry: () => Promise<ProfileRegistry> = loadProfiles,
) {
  let current: LearnerWorkspace | null = null;
  let switching = false;
  let generation = 0;
  let stale = false;
  const blockers = new Map<symbol, SwitchBlocker>();
  function assertReady() {
    const first = blockers.values().next();
    if (!first.done) throw new Error(reasons[first.value]);
    if (current?.pendingOperations()) throw new Error("请等待档案存储操作结束");
  }
  return Object.freeze({
    current: () => current,
    isSwitching: () => switching,
    isStale: () => stale,
    invalidate() {
      generation++;
      stale = true;
      current?.invalidate();
    },
    block(reason: SwitchBlocker) {
      const token = Symbol(reason);
      blockers.set(token, reason);
      return () => {
        blockers.delete(token);
      };
    },
    async select(id: string) {
      if (switching) throw new Error("正在切换档案，请等待");
      assertReady();
      switching = true;
      const expectedGeneration = generation;
      try {
        const registry = await readRegistry();
        if (generation !== expectedGeneration) throw new Error("档案状态已变化，请重新选择");
        // An edit/request may have started while reading IndexedDB.
        assertReady();
        const candidate = createLearnerWorkspace(storage, { registry, id });
        // No await between validation, closing the old handle and assignment.
        // A failed validation/close leaves the original workspace usable.
        current?.close();
        current = candidate;
        stale = false;
        return candidate;
      } finally {
        switching = false;
      }
    },
  });
}
