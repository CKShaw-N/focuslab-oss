import { PageHeader } from "@/components/layout/page-header";
import { ParentTasks } from "@/features/parent-controls";

export default function ParentTasksPage() {
  return (
    <>
      <PageHeader
        eyebrow="监护人中心 · 训练任务"
        title="安排每日与每周任务"
        description="用清晰、可完成的目标帮助儿童建立稳定训练节奏。"
      />
      <ParentTasks />
    </>
  );
}
