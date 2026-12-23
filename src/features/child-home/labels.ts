// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { ModuleCategory } from "@/module-system";
import type { ChildModuleAvailability } from "./types";

export const childModuleCategoryLabels: Readonly<Record<ModuleCategory, string>> = {
  attention: "专注力",
  memory: "记忆力",
  language: "语言",
  math: "数学",
};

export const childModuleRestrictionLabels: Readonly<
  Record<Exclude<ChildModuleAvailability["reason"], "available">, string>
> = {
  disabled: "这个训练目前已暂停",
  "not-installed": "这个训练目前不可用",
  "age-restricted": "这个训练不适合当前年龄",
  "device-restricted": "请换一台支持的设备再试",
  "parent-restricted": "家长暂未开放这个训练",
  "outside-available-time": "现在不在家长设置的可用时段内",
  "daily-limit-reached": "今天的训练时间已经用完",
};
