// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import Link from "next/link";
import type { ReactNode } from "react";

import { Badge, Card, CardBody, CardFooter, CardHeader } from "@/components/ui";
import type { PortalRole } from "@/permissions";
import { getCurrentMockRole } from "@/services/identity/mock-session";
import { canAccessPortalSession } from "@/services/identity/portal-access";

const roleLabels: Readonly<Record<PortalRole, string>> = {
  child: "儿童",
  parent: "监护人",
  admin: "监护人",
};

const portalLabels: Readonly<Record<PortalRole, string>> = {
  child: "儿童端",
  parent: "监护人中心",
  admin: "监护人中心",
};

export interface PortalAccessGateProps {
  readonly children: ReactNode;
  readonly requiredRole: PortalRole;
}

export async function PortalAccessGate({ children, requiredRole }: PortalAccessGateProps) {
  const currentRole = await getCurrentMockRole();
  if (await canAccessPortalSession(requiredRole)) return <>{children}</>;

  return (
    <Card aria-labelledby="portal-access-denied-title">
      <CardHeader>
        <Badge tone="warning">访问受限</Badge>
        <h1 id="portal-access-denied-title">当前身份不能进入{portalLabels[requiredRole]}</h1>
      </CardHeader>
      <CardBody>
        <p>
          现在使用的是{roleLabels[currentRole]}身份。请返回儿童端，通过右上角锁形入口验证监护人密码。
        </p>
      </CardBody>
      <CardFooter>
        <Link className="button button--secondary button--md" href="/child">
          返回儿童端
        </Link>
      </CardFooter>
    </Card>
  );
}
