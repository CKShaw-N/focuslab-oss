// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useState } from "react";

import {
  Badge,
  Button,
  Card,
  CardBody,
  CardHeader,
  EmptyState,
  Input,
  LoadingState,
  Select,
  Switch,
} from "@/components/ui";
import { initialModuleManifests } from "@/modules";
import { parentTaskDraftSchema } from "@/permissions";
import type { ParentControlRepository } from "@/services";

import { useParentControlSnapshot } from "./use-parent-control-snapshot";

export interface ParentTasksProps {
  readonly repository?: ParentControlRepository;
}

export function ParentTasks({ repository }: ParentTasksProps) {
  const { busy, error, save, snapshot } = useParentControlSnapshot(repository);
  const [title, setTitle] = useState("");
  const [frequency, setFrequency] = useState("daily");
  const [moduleId, setModuleId] = useState("schulte-grid");
  const [targetMinutes, setTargetMinutes] = useState("10");
  const [notice, setNotice] = useState<string | null>(null);

  if (!snapshot)
    return error ? <p role="alert">{error}</p> : <LoadingState label="正在加载训练任务" />;

  const persist = (tasks: unknown) =>
    save({ ...snapshot, tasks, updatedAt: new Date().toISOString() });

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
          <Badge tone="primary">每日 / 每周</Badge>
          <h2>新建训练任务</h2>
        </CardHeader>
        <CardBody>
          <form
            className="parent-form"
            onSubmit={(event) => {
              event.preventDefault();
              const parsed = parentTaskDraftSchema.safeParse({
                title,
                frequency,
                moduleId,
                targetMinutes: Number(targetMinutes),
              });
              if (!parsed.success) {
                setNotice(parsed.error.issues[0]?.message ?? "任务设置无效");
                return;
              }
              const task = {
                ...parsed.data,
                id: crypto.randomUUID(),
                completed: false,
                createdAt: new Date().toISOString(),
              };
              void persist([task, ...snapshot.tasks]).then((saved) => {
                if (saved) {
                  setTitle("");
                  setNotice("训练任务已创建");
                }
              });
            }}
          >
            <Input
              label="任务名称"
              maxLength={80}
              value={title}
              onChange={(event) => setTitle(event.currentTarget.value)}
            />
            <Select
              label="任务周期"
              options={[
                { value: "daily", label: "每日" },
                { value: "weekly", label: "每周" },
              ]}
              value={frequency}
              onChange={(event) => setFrequency(event.currentTarget.value)}
            />
            <Select
              label="训练模块"
              options={initialModuleManifests.map((module) => ({
                value: module.id,
                label: module.name,
              }))}
              value={moduleId}
              onChange={(event) => setModuleId(event.currentTarget.value)}
            />
            <Input
              label="目标时长（分钟）"
              min={1}
              max={180}
              type="number"
              value={targetMinutes}
              onChange={(event) => setTargetMinutes(event.currentTarget.value)}
            />
            <Button disabled={busy} isLoading={busy} type="submit">
              添加任务
            </Button>
          </form>
        </CardBody>
      </Card>
      <section aria-labelledby="task-list-title" className="parent-task-list">
        <h2 id="task-list-title">任务状态</h2>
        {snapshot.tasks.length === 0 ? (
          <EmptyState title="还没有训练任务" description="先创建一项每日或每周任务。" />
        ) : (
          snapshot.tasks.map((task) => (
            <Card key={task.id}>
              <CardBody>
                <div className="parent-task-row">
                  <div>
                    <Badge tone={task.frequency === "daily" ? "primary" : "warning"}>
                      {task.frequency === "daily" ? "每日" : "每周"}
                    </Badge>
                    <h3>{task.title}</h3>
                    <p>目标 {task.targetMinutes} 分钟</p>
                  </div>
                  <Switch
                    checked={task.completed}
                    disabled={busy}
                    label={task.completed ? "已完成" : "待完成"}
                    onCheckedChange={(completed) =>
                      void persist(
                        snapshot.tasks.map((candidate) =>
                          candidate.id === task.id ? { ...candidate, completed } : candidate,
                        ),
                      )
                    }
                  />
                </div>
              </CardBody>
            </Card>
          ))
        )}
      </section>
    </div>
  );
}
