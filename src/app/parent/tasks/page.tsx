// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { PageHeader } from "@/components/layout/page-header";
import { ParentTasks } from "@/features/parent-controls";

export default function ParentTasksPage() {
  return (
    <>
      <PageHeader
        eyebrow="训练任务"
        title="安排每日与每周任务"
        description="布置的任务会出现在孩子首页的“今天做什么”里。"
      />
      <ParentTasks />
    </>
  );
}
