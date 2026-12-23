// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { initialModuleManifests } from "@/modules";
import { SCHULTE_GRID_SIZES, SCHULTE_TRAINING_MODES } from "@/modules/schulte-grid";

import { parentControlSnapshotSchema } from "./schemas";
import type { ParentControlSnapshot } from "./types";

export const DEFAULT_PARENT_CONTROL_UPDATED_AT = "2026-07-16T00:00:00.000Z";

export function createDefaultParentControlSnapshot(): ParentControlSnapshot {
  return parentControlSnapshotSchema.parse({
    schemaVersion: 1,
    child: { id: "demo-child", name: "小宇", age: 8 },
    modulePolicies: initialModuleManifests.map((module) => ({
      moduleId: module.id,
      authorized: true,
      allowedSizes: module.id === "schulte-grid" ? SCHULTE_GRID_SIZES : [],
      allowedModes: module.id === "schulte-grid" ? SCHULTE_TRAINING_MODES : [],
      sessionMinutes: 15,
      dailyMinutes: 45,
      availabilityWindows: [{ start: "00:00", end: "23:59" }],
    })),
    tasks: [],
    updatedAt: DEFAULT_PARENT_CONTROL_UPDATED_AT,
  });
}
