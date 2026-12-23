// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { Badge, Card, CardBody, CardFooter, CardHeader } from "@/components/ui";

export default function AdminHomePage() {
  return (
    <>
      <PageHeader
        description="管理平台上有哪些训练，以及每次改动的记录。"
        eyebrow="平台管理"
        title="平台模块概览"
      />
      <Card>
        <CardHeader>
          <Badge tone="primary">系统管理</Badge>
          <h2>模块管理中心</h2>
        </CardHeader>
        <CardBody>
          <p>管理已随平台发布的模块，可调整启停、首页显示和排序，并查看操作日志。</p>
        </CardBody>
        <CardFooter>
          <Link className="button button--primary button--md" href="/admin/modules">
            进入模块管理
          </Link>
        </CardFooter>
      </Card>
    </>
  );
}
