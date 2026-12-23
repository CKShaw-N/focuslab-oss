// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import Link from "next/link";

import { Card, CardBody } from "@/components/ui";

export default function NotFoundPage() {
  return (
    <main className="status-page" id="main-content">
      <div className="status-page__content">
        <Card>
          <CardBody className="stack">
            <Badge404 />
            <h1>这个页面暂时找不到</h1>
            <p>可能是地址发生了变化，也可能是内容还没有开放。</p>
            <div>
              <HomeLink />
            </div>
          </CardBody>
        </Card>
      </div>
    </main>
  );
}

function Badge404() {
  return <span className="badge badge--primary">404</span>;
}

function HomeLink() {
  return (
    <Link className="button button--primary button--md" href="/">
      返回首页
    </Link>
  );
}
