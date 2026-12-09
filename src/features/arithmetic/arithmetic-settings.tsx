"use client";

import { useState, type FormEvent } from "react";

import { Button, Card, CardBody, Input, Select, Switch } from "@/components/ui";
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

  const updateNumber = (
    key: "minOperand" | "maxOperand" | "questionCount" | "timeLimitSeconds" | "startingDifficulty",
    value: string,
  ) => setSettings((current) => ({ ...current, [key]: Number(value) }));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const result = arithmeticSettingsSchema.safeParse(settings);
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "请检查训练设置");
      return;
    }
    setError(null);
    onStart(result.data);
  };

  return (
    <Card className="arithmetic-settings">
      <CardBody>
        <div className="arithmetic-settings__intro">
          <div>
            <h2>准备一组适合你的题目</h2>
            <p>已安全保留 {recordCount} 次训练记录。范围会随难度逐步扩展。</p>
          </div>
          <span className="arithmetic-level">起始难度 {settings.startingDifficulty}/5</span>
        </div>
        <form className="arithmetic-settings__form" onSubmit={submit}>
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
          <div className="arithmetic-settings__switches">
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
          {error ? (
            <p className="arithmetic-message arithmetic-message--error" role="alert">
              {error}
            </p>
          ) : null}
          <Button isLoading={busy} size="lg" type="submit">
            开始口算训练
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}
