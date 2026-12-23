// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useState } from "react";

import { Badge, Button, Card, CardBody, CardHeader, Input, LoadingState } from "@/components/ui";
import { childProfileDraftSchema } from "@/permissions";
import type { ParentControlRepository } from "@/services";

import { useParentControlSnapshot } from "./use-parent-control-snapshot";

export interface ParentOverviewProps {
  readonly repository?: ParentControlRepository;
}

export function ParentOverview({ repository }: ParentOverviewProps) {
  const { busy, error, save, snapshot } = useParentControlSnapshot(repository);
  const [notice, setNotice] = useState<string | null>(null);

  if (!snapshot)
    return error ? <p role="alert">{error}</p> : <LoadingState label="正在加载儿童档案" />;

  const completedTasks = snapshot.tasks.filter((task) => task.completed).length;

  return (
    <div className="parent-grid">
      {error ? (
        <p className="parent-notice parent-notice--error" role="alert">
          {error}
        </p>
      ) : null}
      {notice ? (
        <p className="parent-notice" role="status">
          {notice}
        </p>
      ) : null}
      <Card>
        <CardHeader>
          <Badge tone="primary">模拟儿童档案</Badge>
          <h2>{snapshot.child.name}的学习设置</h2>
          <p>数据仓库已支持服务端持久化；正式身份接入后可按家庭加载儿童档案。</p>
        </CardHeader>
        <CardBody>
          <form
            className="parent-form"
            onSubmit={(event) => {
              event.preventDefault();
              const formData = new FormData(event.currentTarget);
              const parsed = childProfileDraftSchema.safeParse({
                name: formData.get("name"),
                age: formData.get("age"),
              });
              if (!parsed.success) {
                setNotice(parsed.error.issues[0]?.message ?? "儿童档案无效");
                return;
              }
              void save({
                ...snapshot,
                child: { ...snapshot.child, ...parsed.data },
                updatedAt: new Date().toISOString(),
              }).then((saved) => setNotice(saved ? "儿童档案已保存" : null));
            }}
          >
            <Input defaultValue={snapshot.child.name} label="儿童姓名" maxLength={40} name="name" />
            <Input
              defaultValue={snapshot.child.age}
              label="年龄"
              min={3}
              max={18}
              name="age"
              type="number"
            />
            <Button disabled={busy} isLoading={busy} type="submit">
              保存档案
            </Button>
          </form>
        </CardBody>
      </Card>
      <Card>
        <CardHeader>
          <h2>本期概览</h2>
        </CardHeader>
        <CardBody>
          <dl className="parent-stats">
            <div>
              <dt>已授权模块</dt>
              <dd>{snapshot.modulePolicies.filter((policy) => policy.authorized).length}</dd>
            </div>
            <div>
              <dt>训练任务</dt>
              <dd>{snapshot.tasks.length}</dd>
            </div>
            <div>
              <dt>已完成</dt>
              <dd>{completedTasks}</dd>
            </div>
          </dl>
        </CardBody>
      </Card>
    </div>
  );
}
