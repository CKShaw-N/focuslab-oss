// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useState } from "react";

import { Badge, Card, CardBody, CardHeader, Input, LoadingState, Switch } from "@/components/ui";
import { initialModuleManifests } from "@/modules";
import {
  SCHULTE_GRID_SIZES,
  SCHULTE_TRAINING_MODE_STRATEGIES,
  type SchulteGridSize,
  type SchulteTrainingMode,
} from "@/modules/schulte-grid";
import {
  moduleAccessPolicySchema,
  positiveMinutesSchema,
  timeOfDaySchema,
  type ModuleAccessPolicy,
} from "@/permissions";
import type { ParentControlRepository } from "@/services";

import { TrainingRhythmSettings } from "@/features/training-coach/training-rhythm-settings";

import { useParentControlSnapshot } from "./use-parent-control-snapshot";

export interface ParentModulesProps {
  readonly repository?: ParentControlRepository;
}

export function ParentModules({ repository }: ParentModulesProps) {
  const { busy, error, save, snapshot } = useParentControlSnapshot(repository);
  const [notice, setNotice] = useState<string | null>(null);

  if (!snapshot)
    return error ? <p role="alert">{error}</p> : <LoadingState label="正在加载模块权限" />;

  const updatePolicy = (moduleId: string, update: (policy: ModuleAccessPolicy) => unknown) => {
    const current = snapshot.modulePolicies.find((policy) => policy.moduleId === moduleId);
    if (!current) return;
    const parsed = moduleAccessPolicySchema.safeParse(update(current));
    if (!parsed.success) {
      setNotice(parsed.error.issues[0]?.message ?? "权限设置无效");
      return;
    }
    const modulePolicies = snapshot.modulePolicies.map((policy) =>
      policy.moduleId === moduleId ? parsed.data : policy,
    );
    void save({ ...snapshot, modulePolicies, updatedAt: new Date().toISOString() }).then(
      (saved) => {
        if (saved) setNotice("模块权限已保存");
      },
    );
  };

  const toggleSize = (policy: ModuleAccessPolicy, size: SchulteGridSize, allowed: boolean) => ({
    ...policy,
    allowedSizes: allowed
      ? [...policy.allowedSizes, size]
      : policy.allowedSizes.filter((candidate) => candidate !== size),
  });
  const toggleMode = (policy: ModuleAccessPolicy, mode: SchulteTrainingMode, allowed: boolean) => ({
    ...policy,
    allowedModes: allowed
      ? [...policy.allowedModes, mode]
      : policy.allowedModes.filter((candidate) => candidate !== mode),
  });

  return (
    <div className="parent-module-list">
      <TrainingRhythmSettings />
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
      {initialModuleManifests.map((module) => {
        const policy = snapshot.modulePolicies.find(
          (candidate) => candidate.moduleId === module.id,
        );
        if (!policy) return null;
        return (
          <Card data-module-id={module.id} key={module.id}>
            <CardHeader>
              <Badge tone={policy.authorized ? "success" : "warning"}>
                {policy.authorized ? "儿童可用" : "未授权"}
              </Badge>
              <h2>{module.name}</h2>
              <p>{module.description}</p>
            </CardHeader>
            <CardBody>
              <div className="parent-policy-grid">
                <Switch
                  checked={policy.authorized}
                  disabled={busy}
                  label="允许儿童使用"
                  description="只改变儿童权限，不卸载模块，也不会删除历史数据。"
                  onCheckedChange={(authorized) =>
                    updatePolicy(module.id, (current) => ({ ...current, authorized }))
                  }
                />
                <Input
                  label="单次训练上限（分钟）"
                  min={1}
                  max={60}
                  type="number"
                  value={String(policy.sessionMinutes)}
                  onChange={(event) => {
                    const result = positiveMinutesSchema.safeParse(event.currentTarget.value);
                    if (result.success && result.data <= 60)
                      updatePolicy(module.id, (current) => ({
                        ...current,
                        sessionMinutes: result.data,
                      }));
                  }}
                />
                <Input
                  label="每日训练上限（分钟）"
                  min={1}
                  max={180}
                  type="number"
                  value={String(policy.dailyMinutes)}
                  onChange={(event) => {
                    const result = positiveMinutesSchema.safeParse(event.currentTarget.value);
                    if (result.success)
                      updatePolicy(module.id, (current) => ({
                        ...current,
                        dailyMinutes: result.data,
                      }));
                  }}
                />
                <Input
                  label="可用开始时间"
                  type="time"
                  value={policy.availabilityWindows[0]?.start ?? "06:00"}
                  onChange={(event) => {
                    const result = timeOfDaySchema.safeParse(event.currentTarget.value);
                    if (result.success)
                      updatePolicy(module.id, (current) => ({
                        ...current,
                        availabilityWindows: [
                          {
                            start: result.data,
                            end: current.availabilityWindows[0]?.end ?? "21:00",
                          },
                        ],
                      }));
                  }}
                />
                <Input
                  label="可用结束时间"
                  type="time"
                  value={policy.availabilityWindows[0]?.end ?? "21:00"}
                  onChange={(event) => {
                    const result = timeOfDaySchema.safeParse(event.currentTarget.value);
                    if (result.success)
                      updatePolicy(module.id, (current) => ({
                        ...current,
                        availabilityWindows: [
                          {
                            start: current.availabilityWindows[0]?.start ?? "06:00",
                            end: result.data,
                          },
                        ],
                      }));
                  }}
                />
              </div>
              {module.id === "schulte-grid" ? (
                <div className="parent-schulte-restrictions">
                  <fieldset>
                    <legend>允许的方格尺寸</legend>
                    <div className="parent-switch-grid">
                      {SCHULTE_GRID_SIZES.map((size) => (
                        <Switch
                          key={size}
                          checked={policy.allowedSizes.includes(size)}
                          disabled={busy}
                          label={`${size}×${size}`}
                          onCheckedChange={(allowed) =>
                            updatePolicy(module.id, (current) => toggleSize(current, size, allowed))
                          }
                        />
                      ))}
                    </div>
                  </fieldset>
                  <fieldset>
                    <legend>允许的训练模式</legend>
                    <div className="parent-switch-grid">
                      {SCHULTE_TRAINING_MODE_STRATEGIES.map((mode) => (
                        <Switch
                          key={mode.id}
                          checked={policy.allowedModes.includes(mode.id)}
                          disabled={busy}
                          label={mode.name}
                          onCheckedChange={(allowed) =>
                            updatePolicy(module.id, (current) =>
                              toggleMode(current, mode.id, allowed),
                            )
                          }
                        />
                      ))}
                    </div>
                  </fieldset>
                </div>
              ) : null}
            </CardBody>
          </Card>
        );
      })}
    </div>
  );
}
