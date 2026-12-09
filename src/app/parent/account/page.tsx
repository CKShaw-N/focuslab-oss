import { PageHeader } from "@/components/layout/page-header";
import {
  GuardianDeviceSessions,
  GuardianSecurityEvents,
  GuardianSessionManager,
} from "@/features/guardian-auth";

export default function GuardianAccountPage() {
  return (
    <>
      <PageHeader
        description="查看当前设备状态、登录活动，并安全退出其他设备。"
        eyebrow="监护人中心 · 账户"
        title="账户与会话"
      />
      <div className="guardian-account-stack">
        <GuardianSessionManager />
        <GuardianSecurityEvents />
        <GuardianDeviceSessions />
      </div>
    </>
  );
}
