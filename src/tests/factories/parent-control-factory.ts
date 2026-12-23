// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import {
  moduleAccessPolicySchema,
  parentControlSnapshotSchema,
  type ChildProfile,
  type ModuleAccessPolicy,
  type ParentControlSnapshot,
  type ParentTask,
} from "@/permissions";

export interface ParentControlFixtureOptions {
  readonly child?: Partial<ChildProfile>;
  readonly modulePolicies?: readonly ModuleAccessPolicy[];
  readonly tasks?: readonly ParentTask[];
  readonly updatedAt?: string;
}

export function createModulePolicyFixture(
  overrides: Partial<ModuleAccessPolicy> = {},
): ModuleAccessPolicy {
  const moduleId = overrides.moduleId ?? "schulte-grid";
  return moduleAccessPolicySchema.parse({
    moduleId,
    authorized: true,
    allowedSizes: moduleId === "schulte-grid" ? [3] : [],
    allowedModes: moduleId === "schulte-grid" ? ["standard-sequence"] : [],
    sessionMinutes: 15,
    dailyMinutes: 45,
    availabilityWindows: [{ start: "00:00", end: "23:59" }],
    ...overrides,
  });
}

export function createParentControlSnapshotFixture(
  options: ParentControlFixtureOptions = {},
): ParentControlSnapshot {
  return parentControlSnapshotSchema.parse({
    schemaVersion: 1,
    child: {
      id: "fixture-child",
      name: "测试儿童",
      age: 8,
      ...options.child,
    },
    modulePolicies: options.modulePolicies ?? [createModulePolicyFixture()],
    tasks: options.tasks ?? [],
    updatedAt: options.updatedAt ?? "2026-07-16T00:00:00.000Z",
  });
}
