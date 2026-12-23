// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import {
  GuardianDeviceSessions,
  GuardianSecurityEvents,
  GuardianSessionManager,
} from "@/features/guardian-auth";
import { DeviceBackupCard } from "@/features/parent-controls/device-backup-card";
import { SupportAuthorLink } from "@/features/support";

export default function GuardianAccountPage() {
  return (
    <>
      <PageHeader
        description="查看当前设备状态、登录活动，并安全退出其他设备。"
        eyebrow="账户与设置"
        title="账户与会话"
      />
      <nav aria-label="更多设置" className="guardian-more-links">
        <Link className="button button--secondary button--md" href="/parent/profiles">
          学习档案
        </Link>
        <Link className="button button--secondary button--md" href="/admin/modules">
          平台模块
        </Link>
        <Link className="button button--secondary button--md" href="/privacy">
          数据与隐私
        </Link>
        <SupportAuthorLink className="button button--secondary button--md" />
      </nav>
      <div className="guardian-account-stack">
        <DeviceBackupCard />
        <GuardianSessionManager />
        <GuardianSecurityEvents />
        <GuardianDeviceSessions />
      </div>
    </>
  );
}
