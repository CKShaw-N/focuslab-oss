// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { initialModuleManifests } from "@/modules/catalog";

/** Each training gets its own tab title, e.g. "舒尔特方格｜专注成长". */
export function moduleTitle(moduleId: string): string {
  return initialModuleManifests.find((manifest) => manifest.id === moduleId)?.name ?? "训练模块";
}
