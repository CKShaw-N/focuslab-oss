// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { ModuleDefinition } from "@/module-system";

export const flashcardsManifest = {
  id: "flashcards",
  name: "记忆卡片",
  description: "使用卡片复习知识与记忆内容。",
  version: "1.1.0",
  route: "/child/modules/flashcards",
  iconAsset: "/assets/modules/flashcards.png",
  status: "installed-active",
  enabled: true,
  homeVisible: true,
  order: 30,
  category: "memory",
  minAge: 6,
  maxAge: 16,
  supportedDevices: ["iphone", "ipad", "desktop"],
  permissions: ["read_profile", "write_training_record", "read_content", "manage_custom_content"],
  configurable: true,
  removable: true,
} as const satisfies ModuleDefinition;
