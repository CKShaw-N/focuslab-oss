// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { ModuleDefinition } from "@/module-system";

export const numberMemoryManifest = {
  id: "number-memory",
  name: "数字记忆",
  description: "训练数字序列的短时记忆能力。",
  version: "1.1.0",
  route: "/child/modules/number-memory",
  iconAsset: "/assets/modules/number-memory.png",
  status: "installed-active",
  enabled: true,
  homeVisible: true,
  order: 40,
  category: "memory",
  minAge: 7,
  maxAge: 16,
  supportedDevices: ["iphone", "ipad", "desktop"],
  permissions: ["read_profile", "write_training_record"],
  configurable: true,
  removable: true,
} as const satisfies ModuleDefinition;
