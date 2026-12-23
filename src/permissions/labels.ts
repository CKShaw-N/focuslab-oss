// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { PermissionDenialReason } from "./types";

export const permissionDenialLabels: Readonly<Record<PermissionDenialReason, string>> = {
  "module-not-authorized": "家长暂未开放这个训练",
  "size-not-authorized": "家长未开放这个方格尺寸",
  "mode-not-authorized": "家长未开放这个训练模式",
  "outside-available-time": "现在不在家长设置的可用时段内",
  "daily-limit-reached": "今天的训练时长已经达到上限",
};
