// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useEffect } from "react";

import { Button, Card, CardBody } from "@/components/ui";

export interface ErrorPageProps {
  readonly error: Error & { digest?: string };
  readonly reset: () => void;
}

export default function ErrorPage({ error, reset }: ErrorPageProps) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="status-page" id="main-content">
      <div className="status-page__content">
        <Card>
          <CardBody className="stack">
            <span className="badge badge--danger">需要重试</span>
            <h1>页面遇到了一点问题</h1>
            <p>你的操作没有丢失。可以先重试，仍有问题时再返回首页。</p>
            <div>
              <Button onClick={reset}>重新加载</Button>
            </div>
          </CardBody>
        </Card>
      </div>
    </main>
  );
}
