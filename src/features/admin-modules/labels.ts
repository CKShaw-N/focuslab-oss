// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type {
  ModuleCategory,
  ModuleDevice,
  ModuleOperationAction,
  ModulePermission,
  ModuleStatus,
} from "@/module-system";

export const moduleCategoryLabels: Readonly<Record<ModuleCategory, string>> = {
  attention: "专注力",
  language: "语言",
  math: "数学",
  memory: "记忆",
};

export const moduleStatusLabels: Readonly<Record<ModuleStatus, string>> = {
  deprecated: "已弃用",
  "installed-active": "已安装 · 启用",
  "installed-disabled": "已安装 · 停用",
  uninstalled: "已卸载",
};

export const moduleDeviceLabels: Readonly<Record<ModuleDevice, string>> = {
  desktop: "桌面",
  ipad: "iPad",
  iphone: "iPhone",
};

export const modulePermissionLabels: Readonly<Record<ModulePermission, string>> = {
  manage_custom_content: "管理自定义内容",
  play_audio: "播放音频",
  read_content: "读取内容",
  read_profile: "读取儿童档案",
  write_training_record: "写入训练记录",
};

export const moduleOperationLabels: Readonly<Record<ModuleOperationAction, string>> = {
  disabled: "停用",
  enabled: "启用",
  "home-hidden": "隐藏首页入口",
  "home-shown": "显示首页入口",
  "order-changed": "调整排序",
  uninstalled: "卸载",
};
