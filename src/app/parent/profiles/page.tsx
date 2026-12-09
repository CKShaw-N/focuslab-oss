import { PageHeader } from "@/components/layout/page-header";
import { ProfileManager } from "@/features/learner-profiles/profile-manager";

export default function ProfilesPage() {
  return (
    <>
      <PageHeader
        eyebrow="监护人中心 · 本机数据"
        title="学习档案"
        description="为同一设备上的学习者准备档案。数据隔离接入中，暂不支持切换身份。"
      />
      <ProfileManager />
    </>
  );
}
