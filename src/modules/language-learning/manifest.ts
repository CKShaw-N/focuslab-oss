// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { ModuleDefinition } from "@/module-system";

export const languageLearningManifest = {
  id: "language-learning",
  name: "语言学习",
  description: "通过分级内容进行语言学习训练。",
  version: "1.0.0",
  route: "/child/modules/language-learning",
  iconAsset: "/assets/modules/language-learning.png",
  status: "installed-active",
  enabled: true,
  homeVisible: true,
  order: 20,
  category: "language",
  minAge: 5,
  maxAge: 16,
  supportedDevices: ["iphone", "ipad", "desktop"],
  permissions: ["read_profile", "write_training_record", "read_content", "play_audio"],
  configurable: true,
  removable: true,
} as const satisfies ModuleDefinition;
