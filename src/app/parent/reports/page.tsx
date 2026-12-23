// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { PageHeader } from "@/components/layout/page-header";
import { ParentReports } from "@/features/parent-controls";

export default function ParentReportsPage() {
  return (
    <>
      <PageHeader
        eyebrow="成长报告"
        title="查看学习与任务概况"
        description="任务完成情况和各项训练的详细数据，包括孩子页面上不再显示的节奏分析。"
      />
      <ParentReports />
    </>
  );
}
