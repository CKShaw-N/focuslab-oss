import Link from "next/link";

import { PageHeader } from "@/components/layout/page-header";
import { Badge, Card, CardBody, CardFooter, CardHeader } from "@/components/ui";

export default function AdminHomePage() {
  return (
    <>
      <PageHeader
        description="集中管理平台模块配置与操作记录。当前管理界面通过统一 Repository 保存配置。"
        eyebrow="监护人中心 · 平台管理"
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
