// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

export const MODULE_STATUSES = [
  "installed-active",
  "installed-disabled",
  "uninstalled",
  "deprecated",
] as const;

export const MODULE_PERMISSIONS = [
  "read_profile",
  "write_training_record",
  "read_content",
  "manage_custom_content",
  "play_audio",
] as const;

export const MODULE_CATEGORIES = ["attention", "memory", "language", "math"] as const;

export const MODULE_DEVICES = ["iphone", "ipad", "desktop"] as const;

export type ModuleStatus = (typeof MODULE_STATUSES)[number];
export type ModulePermission = (typeof MODULE_PERMISSIONS)[number];
export type ModuleCategory = (typeof MODULE_CATEGORIES)[number];
export type ModuleDevice = (typeof MODULE_DEVICES)[number];

export interface ModuleDefinition {
  readonly id: string;
  readonly name: string;
  readonly description?: string | undefined;
  readonly version: string;
  readonly route: string;
  readonly settingsRoute?: string | undefined;
  readonly iconAsset: string;
  readonly status: ModuleStatus;
  readonly enabled: boolean;
  readonly homeVisible: boolean;
  readonly order: number;
  readonly category: ModuleCategory;
  readonly minAge: number;
  readonly maxAge: number;
  readonly supportedDevices: readonly ModuleDevice[];
  readonly permissions: readonly ModulePermission[];
  readonly configurable: boolean;
  readonly removable: boolean;
}

export interface ModuleQuery {
  readonly age?: number;
  readonly device?: ModuleDevice;
  readonly enabled?: boolean;
  readonly category?: ModuleCategory;
  readonly status?: ModuleStatus;
}
