// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { NavigationItem, PortalNavigation } from "@/types/navigation";

export const portalLinks: readonly NavigationItem[] = [
  { href: "/child", icon: "student", label: "儿童端" },
  { href: "/parent", icon: "users-three", label: "监护人中心" },
];

export const childNavigation: PortalNavigation = {
  ariaLabel: "儿童端导航",
  eyebrow: "儿童学习空间",
  items: [
    { exact: true, href: "/child", icon: "house", label: "学习首页" },
    { href: "/child/tasks", icon: "check-square", label: "待办清单" },
    { href: "/child/notebook", icon: "book-open-text", label: "专注笔记本" },
  ],
};

export const guardianNavigation: PortalNavigation = {
  ariaLabel: "监护人中心导航",
  eyebrow: "监护人管理空间",
  items: [
    { exact: true, href: "/parent", icon: "house", label: "监护概览" },
    { href: "/parent/tasks", icon: "check-square", label: "训练任务" },
    { href: "/parent/reports", icon: "chart-bar", label: "成长报告" },
    { href: "/parent/modules", icon: "shield-check", label: "训练权限" },
    { href: "/parent/ai-learning", icon: "squares-four", label: "AI 学习" },
    { href: "/parent/account", icon: "lock-key", label: "账户与设置" },
  ],
};
