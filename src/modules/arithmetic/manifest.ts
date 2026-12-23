// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { ModuleDefinition } from "@/module-system";

export const arithmeticManifest = {
  id: "arithmetic",
  name: "心算训练",
  description: "训练基础运算速度与准确率。",
  version: "1.1.0",
  route: "/child/modules/arithmetic",
  iconAsset: "/assets/modules/arithmetic.png",
  status: "installed-active",
  enabled: true,
  homeVisible: true,
  order: 50,
  category: "math",
  minAge: 6,
  maxAge: 16,
  supportedDevices: ["iphone", "ipad", "desktop"],
  permissions: ["read_profile", "write_training_record"],
  configurable: true,
  removable: true,
} as const satisfies ModuleDefinition;
