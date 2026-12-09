import { PageHeader } from "@/components/layout/page-header";
import { ParentModules } from "@/features/parent-controls";

export default function ParentModulesPage() {
  return (
    <>
      <PageHeader
        eyebrow="监护人中心 · 模块权限"
        title="控制训练内容与时间"
        description="统一设置模块授权、舒尔特尺寸与模式、单次和每日时长及可用时段。"
      />
      <ParentModules />
    </>
  );
}
