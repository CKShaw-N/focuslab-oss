// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { PageHeader } from "@/components/layout/page-header";
import { ParentOverview } from "@/features/parent-controls";

export default function ParentHomePage() {
  return (
    <>
      <PageHeader
        description="看看孩子今天练了什么，安排任务，调整能玩的训练。"
        eyebrow="监护人中心"
        title="陪伴成长，从理解开始"
      />
      <ParentOverview />
    </>
  );
}
