// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { ModuleDefinition } from "@/module-system";

export const schulteGridManifest = {
  id: "schulte-grid",
  name: "舒尔特方格",
  description: "专注力与视觉搜索训练模块。",
  version: "1.1.0",
  route: "/child/modules/schulte-grid",
  settingsRoute: "/admin/modules/schulte-grid",
  iconAsset: "/assets/modules/schulte-grid.png",
  status: "installed-active",
  enabled: true,
  homeVisible: true,
  order: 10,
  category: "attention",
  minAge: 5,
  maxAge: 16,
  supportedDevices: ["iphone", "ipad", "desktop"],
  permissions: ["read_profile", "write_training_record"],
  configurable: true,
  removable: false,
} as const satisfies ModuleDefinition;
