// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { PageHeader } from "@/components/layout/page-header";
import { AdminModuleManager } from "@/features/admin-modules";

export default function AdminModulesPage() {
  return (
    <>
      <PageHeader
        description="打开或关闭平台上的训练。改动只保存在这台设备上，关闭训练不会删除以前的成绩。"
        eyebrow="平台模块"
        title="模块管理中心"
      />
      <AdminModuleManager />
    </>
  );
}
