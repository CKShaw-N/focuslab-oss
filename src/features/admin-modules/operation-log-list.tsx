// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { Badge, Card, CardBody, CardHeader, EmptyState, Icon } from "@/components/ui";
import type { ModuleOperationLog } from "@/module-system";

import { moduleOperationLabels } from "./labels";

export interface OperationLogListProps {
  readonly logs: readonly ModuleOperationLog[];
}

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "medium",
  timeStyle: "short",
});

export function OperationLogList({ logs }: OperationLogListProps) {
  return (
    <Card aria-labelledby="module-operation-log-title" className="module-operation-log-card">
      <CardHeader>
        <div className="admin-module-section-heading">
          <span className="admin-module-section-heading__icon">
            <Icon name="clock-counter-clockwise" size="lg" weight="fill" />
          </span>
          <div>
            <Badge tone="primary">审计记录</Badge>
            <h2 id="module-operation-log-title">操作日志</h2>
            <p>记录当前配置仓库中的模块操作，最多保留最近 200 条。</p>
          </div>
        </div>
      </CardHeader>
      <CardBody>
        {logs.length === 0 ? (
          <EmptyState
            description="启停、首页显示、排序和卸载操作会显示在这里。"
            title="暂无操作日志"
          />
        ) : (
          <ol className="module-operation-log">
            {logs.map((log) => (
              <li key={log.id}>
                <div>
                  <strong>{log.moduleName}</strong>
                  <span>{log.summary}</span>
                </div>
                <div className="module-operation-log__meta">
                  <Badge>{moduleOperationLabels[log.action]}</Badge>
                  <time dateTime={log.occurredAt}>
                    {dateFormatter.format(new Date(log.occurredAt))}
                  </time>
                </div>
              </li>
            ))}
          </ol>
        )}
      </CardBody>
    </Card>
  );
}
