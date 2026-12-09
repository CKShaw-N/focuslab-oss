import { PageHeader } from "@/components/layout/page-header";
import { ParentReports } from "@/features/parent-controls";

export default function ParentReportsPage() {
  return (
    <>
      <PageHeader
        eyebrow="监护人中心 · 成长报告"
        title="查看学习与任务概况"
        description="查看任务完成情况、模块权限和此浏览器已保存的语言学习与记忆宫殿记录。"
      />
      <ParentReports />
    </>
  );
}
