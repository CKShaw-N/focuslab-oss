// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useState, useSyncExternalStore } from "react";

import { Badge, Card, CardBody, CardHeader, Input, Switch } from "@/components/ui";

import { TRAINING_GROUP_LABELS } from "./groups";
import {
  loadTrainingCoachSettings,
  saveTrainingCoachSettings,
  trainingCoachSettingsSchema,
  type TrainingCoachSettings,
} from "./settings";

const numberFields = [
  {
    key: "rotationMinutes",
    label: `同一组练多少分钟后建议换组`,
    hint: `例如${TRAINING_GROUP_LABELS.left}练够了，就建议去${TRAINING_GROUP_LABELS.right}。填 0 不提醒。`,
  },
  {
    key: "breakEveryQuestions",
    label: "做多少道题后建议休息",
    hint: "按这一次连续做的题数。填 0 不按题数提醒。",
  },
  {
    key: "breakEveryMinutes",
    label: "连续练多少分钟后建议休息",
    hint: "只是建议，孩子可以选择再练一会儿；到家长的单次上限时仍会停下。填 0 不按时间提醒。",
  },
] as const;

const subscribeToNothing = () => () => undefined;

/** Parent settings for the in-training coach, kept on this device. */
export function TrainingRhythmSettings() {
  // Settings live in this browser, so read them only after hydration.
  const isClient = useSyncExternalStore(
    subscribeToNothing,
    () => true,
    () => false,
  );
  const [edited, setSettings] = useState<TrainingCoachSettings | null>(null);
  const settings = edited ?? (isClient ? loadTrainingCoachSettings(window.localStorage) : null);
  const [notice, setNotice] = useState<string | null>(null);
  if (!settings) return null;

  const update = (next: TrainingCoachSettings) => {
    const parsed = trainingCoachSettingsSchema.safeParse(next);
    if (!parsed.success) {
      setNotice("请填写 0 或正整数");
      return;
    }
    try {
      setSettings(saveTrainingCoachSettings(window.localStorage, parsed.data));
      setNotice("训练节奏已保存在这台设备");
    } catch {
      setNotice("保存失败，请检查浏览器存储空间");
    }
  };

  return (
    <Card data-testid="training-rhythm-settings">
      <CardHeader>
        <Badge tone="primary">这台设备</Badge>
        <h2>训练节奏</h2>
        <p>
          训练分成{TRAINING_GROUP_LABELS.left}和{TRAINING_GROUP_LABELS.right}
          两组。训练中会在一轮结束或两题之间温和地鼓励孩子、建议换组或休息，不会打断正在做的题。
        </p>
      </CardHeader>
      <CardBody>
        <div className="parent-policy-grid">
          {numberFields.map((field) => (
            <Input
              hint={field.hint}
              inputMode="numeric"
              key={field.key}
              label={field.label}
              min={0}
              type="number"
              value={String(settings[field.key])}
              onChange={(event) =>
                update({ ...settings, [field.key]: Number(event.currentTarget.value) })
              }
            />
          ))}
          <Switch
            checked={settings.funFacts}
            label="显示学习小知识"
            description="在休息点偶尔显示“你知道吗”，内容都来自公开的研究。"
            onCheckedChange={(funFacts) => update({ ...settings, funFacts })}
          />
        </div>
        {notice ? (
          <p className="parent-notice" role="status">
            {notice}
          </p>
        ) : null}
      </CardBody>
    </Card>
  );
}
