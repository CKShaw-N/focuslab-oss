// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { ModuleDefinition } from "@/module-system";

export const memoryPalaceManifest = {
  id: "memory-palace",
  name: "记忆宫殿",
  description: "使用空间联想方法组织和记忆信息。",
  version: "1.0.0",
  route: "/child/modules/memory-palace",
  iconAsset: "/assets/modules/memory-palace.png",
  status: "installed-active",
  enabled: true,
  homeVisible: true,
  order: 60,
  category: "memory",
  minAge: 8,
  maxAge: 16,
  supportedDevices: ["ipad", "desktop"],
  permissions: ["read_profile", "write_training_record", "read_content"],
  configurable: true,
  removable: true,
} as const satisfies ModuleDefinition;
