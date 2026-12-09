import { PageHeader } from "@/components/layout/page-header";
import { AdminModuleManager } from "@/features/admin-modules";

export default function AdminModulesPage() {
  return (
    <>
      <PageHeader
        description="管理随平台发布的功能引擎。所有更改保存在当前浏览器，卸载不会删除历史训练数据。"
        eyebrow="监护人中心 · 平台模块"
        title="模块管理中心"
      />
      <AdminModuleManager />
    </>
  );
}
