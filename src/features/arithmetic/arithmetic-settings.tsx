// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useId, useState, type FormEvent } from "react";

import { Button, Icon, Input, Select, Switch } from "@/components/ui";
import { arithmeticSettingsSchema, type ArithmeticSettings } from "@/modules/arithmetic";

export interface ArithmeticSettingsProps {
  readonly busy: boolean;
  readonly initialSettings: ArithmeticSettings;
  readonly recordCount: number;
  readonly onStart: (settings: ArithmeticSettings) => void;
}

export function ArithmeticSettingsForm({
  busy,
  initialSettings,
  onStart,
  recordCount,
}: ArithmeticSettingsProps) {
  const [settings, setSettings] = useState(initialSettings);
  const [error, setError] = useState<string | null>(null);
  const [showSettings, setShowSettings] = useState(false);
  const settingsId = useId();

  const updateNumber = (
    key: "minOperand" | "maxOperand" | "questionCount" | "timeLimitSeconds" | "startingDifficulty",
    value: string,
  ) => setSettings((current) => ({ ...current, [key]: Number(value) }));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = arithmeticSettingsSchema.safeParse(settings);
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "请检查训练设置");
      setShowSettings(true);
      return;
    }
    setError(null);
    onStart(result.data);
  };

  const operationLabel = {
    mixed: "混合运算",
    add: "加法",
    subtract: "减法",
    multiply: "乘法",
    divide: "除法",
  }[settings.operation];

  return (
    <form className="arithmetic-settings" onSubmit={submit}>
      <section className="training-launch" aria-labelledby="arithmetic-launch-title">
        <div className="arithmetic-launch__head">
          <h2 id="arithmetic-launch-title">准备好一组题了</h2>
          <p>已保留 {recordCount} 次训练记录。答得好，难度会自动往上走。</p>
        </div>
        <ul className="training-launch__chips" aria-label="本组题目">
          <li>{operationLabel}</li>
          <li>
            {settings.minOperand}–{settings.maxOperand}
          </li>
          <li>{settings.questionCount} 题</li>
          <li>
            {settings.timeLimitSeconds === 0 ? "不限时" : `限时 ${settings.timeLimitSeconds} 秒`}
          </li>
          <li>起始难度 {settings.startingDifficulty}/5</li>
        </ul>
        {error && !showSettings ? (
          <p className="arithmetic-message arithmetic-message--error" role="alert">
            {error}
          </p>
        ) : null}
        <Button className="training-launch__start" isLoading={busy} size="lg" type="submit">
          <Icon name="play" weight="fill" />
          开始心算训练
        </Button>
        <div className="training-launch__footer">
          <Button
            aria-controls={settingsId}
            aria-expanded={showSettings}
            size="sm"
            variant="quiet"
            onClick={() => setShowSettings((open) => !open)}
          >
            <Icon name="sliders-horizontal" />
            {showSettings ? "收起题目设置" : "调整题目"}
          </Button>
        </div>
      </section>
      <section
        aria-label="题目设置"
        className="training-settings"
        hidden={!showSettings}
        id={settingsId}
      >
        <div className="training-settings__header">
          <h2>题目设置</h2>
        </div>
        <div className="training-settings__grid">
          <Select
            label="运算类型"
            options={[
              { value: "mixed", label: "混合运算" },
              { value: "add", label: "加法" },
              { value: "subtract", label: "减法" },
              { value: "multiply", label: "乘法" },
              { value: "divide", label: "除法" },
            ]}
            value={settings.operation}
            onChange={(event) =>
              setSettings((current) => ({
                ...current,
                operation: event.target.value as ArithmeticSettings["operation"],
              }))
            }
          />
          <Input
            label="最小数值"
            max={9_999}
            min={0}
            type="number"
            value={settings.minOperand}
            onChange={(event) => updateNumber("minOperand", event.target.value)}
          />
          <Input
            label="最大数值"
            max={10_000}
            min={1}
            type="number"
            value={settings.maxOperand}
            onChange={(event) => updateNumber("maxOperand", event.target.value)}
          />
          <Input
            label="题目数量"
            max={100}
            min={1}
            type="number"
            value={settings.questionCount}
            onChange={(event) => updateNumber("questionCount", event.target.value)}
          />
          <Input
            hint="0 表示不限时，最多 1800 秒"
            label="训练时间（秒）"
            max={1_800}
            min={0}
            type="number"
            value={settings.timeLimitSeconds}
            onChange={(event) => updateNumber("timeLimitSeconds", event.target.value)}
          />
          <Select
            label="起始难度"
            options={[1, 2, 3, 4, 5].map((level) => ({
              value: String(level),
              label: `${level} 级`,
            }))}
            value={String(settings.startingDifficulty)}
            onChange={(event) => updateNumber("startingDifficulty", event.target.value)}
          />
        </div>
        <div className="training-settings__switches">
          <Switch
            checked={settings.allowNegativeResults}
            label="允许负数结果"
            onCheckedChange={(checked) =>
              setSettings((current) => ({ ...current, allowNegativeResults: checked }))
            }
          />
          <Switch
            checked={settings.allowRemainders}
            label="允许除法余数"
            onCheckedChange={(checked) =>
              setSettings((current) => ({ ...current, allowRemainders: checked }))
            }
          />
          <Switch
            checked={settings.showHints}
            label="显示解题提示"
            onCheckedChange={(checked) =>
              setSettings((current) => ({ ...current, showHints: checked }))
            }
          />
        </div>
        {error && showSettings ? (
          <p className="arithmetic-message arithmetic-message--error" role="alert">
            {error}
          </p>
        ) : null}
      </section>
    </form>
  );
}
