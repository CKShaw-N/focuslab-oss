import { PageHeader } from "@/components/layout/page-header";
import { ParentOverview } from "@/features/parent-controls";

export default function ParentHomePage() {
  return (
    <>
      <PageHeader
        description="儿童支持、成长反馈与平台配置集中在同一个受密码保护的管理空间。"
        eyebrow="监护人中心"
        title="陪伴成长，从理解开始"
      />
      <ParentOverview />
    </>
  );
}
