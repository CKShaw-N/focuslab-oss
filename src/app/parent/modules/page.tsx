// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { PageHeader } from "@/components/layout/page-header";
import { ParentModules } from "@/features/parent-controls";

export default function ParentModulesPage() {
  return (
    <>
      <PageHeader
        eyebrow="训练权限"
        title="控制训练内容与时间"
        description="选择孩子能玩哪些训练，每次和每天能玩多久，以及几点到几点可以玩。"
      />
      <ParentModules />
    </>
  );
}
