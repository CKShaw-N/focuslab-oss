// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { Badge, Card, CardBody, CardHeader, EmptyState, LoadingState } from "@/components/ui";
import { initialModuleManifests } from "@/modules";
import type { ParentControlRepository } from "@/services";

import { useParentControlSnapshot } from "./use-parent-control-snapshot";
import { LocalLearningReports } from "./local-learning-reports";
import { SchulteRhythmReport } from "./schulte-rhythm-report";

export interface ParentReportsProps {
  readonly repository?: ParentControlRepository;
}

export function ParentReports({ repository }: ParentReportsProps) {
  const { error, snapshot } = useParentControlSnapshot(repository);
  if (!snapshot)
    return error ? <p role="alert">{error}</p> : <LoadingState label="正在整理成长报告" />;

  const completed = snapshot.tasks.filter((task) => task.completed).length;
  const completionRate =
    snapshot.tasks.length === 0 ? 0 : Math.round((completed / snapshot.tasks.length) * 100);

  return (
    <div className="parent-grid">
      <Card>
        <CardHeader>
          <Badge tone="primary">任务报告</Badge>
          <h2>{snapshot.child.name}的完成情况</h2>
        </CardHeader>
        <CardBody>
          <dl className="parent-stats">
            <div>
              <dt>任务总数</dt>
              <dd>{snapshot.tasks.length}</dd>
            </div>
            <div>
              <dt>已完成</dt>
              <dd>{completed}</dd>
            </div>
            <div>
              <dt>完成率</dt>
              <dd>{completionRate}%</dd>
            </div>
          </dl>
        </CardBody>
      </Card>
      <Card>
        <CardHeader>
          <h2>模块授权摘要</h2>
        </CardHeader>
        <CardBody>
          {snapshot.modulePolicies.length === 0 ? (
            <EmptyState title="暂无权限信息" description="请先配置儿童可用模块。" />
          ) : (
            <ul className="parent-report-list">
              {snapshot.modulePolicies.map((policy) => {
                const moduleDefinition = initialModuleManifests.find(
                  (candidate) => candidate.id === policy.moduleId,
                );
                return (
                  <li key={policy.moduleId}>
                    <span>{moduleDefinition?.name ?? policy.moduleId}</span>
                    <Badge tone={policy.authorized ? "success" : "warning"}>
                      {policy.authorized ? `每日 ${policy.dailyMinutes} 分钟` : "未授权"}
                    </Badge>
                  </li>
                );
              })}
            </ul>
          )}
        </CardBody>
      </Card>
      <p className="parent-report-note">
        任务与权限按当前儿童展示；下方学习记录来自此浏览器，尚未与儿童账号关联。
      </p>
      <SchulteRhythmReport />
      <LocalLearningReports />
    </div>
  );
}
