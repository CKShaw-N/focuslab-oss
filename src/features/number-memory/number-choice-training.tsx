"use client";

import { useState } from "react";

import { Badge, Button, Card, CardBody, CardHeader, Select } from "@/components/ui";
import {
  createChoiceQuestion,
  formatNumberCode,
  numberMemoryTrainingModeSchema,
  type NumberChoiceQuestion,
  type NumberCode,
  type NumberMemoryRandom,
} from "@/modules/number-memory";

import { NumberCodeVisual } from "./number-code-visual";
import { NumberTrainingFocus } from "./number-training-focus";
import { reportTrainingEvent } from "@/features/training-coach";

export interface NumberChoiceTrainingProps {
  readonly codes: readonly NumberCode[];
  readonly random?: NumberMemoryRandom;
}

type ChoiceResult = "correct" | "incorrect" | null;

export function NumberChoiceTraining({ codes, random = Math.random }: NumberChoiceTrainingProps) {
  const [mode, setMode] = useState<NumberChoiceQuestion["mode"]>("number-to-image");
  const [question, setQuestion] = useState(() => createChoiceQuestion(codes, mode, random));
  const [result, setResult] = useState<ChoiceResult>(null);

  const createNext = (nextMode = mode) => {
    setQuestion(createChoiceQuestion(codes, nextMode, random));
    setResult(null);
  };

  return (
    <NumberTrainingFocus title="选择训练">
      <Card>
        <CardHeader>
          <Badge tone="primary">选择训练</Badge>
          <h2>{mode === "number-to-image" ? "数字选图" : "图片选数字"}</h2>
          <p>使用 0–99 编码建立数字与视觉形象的双向联系。</p>
        </CardHeader>
        <CardBody>
          <Select
            label="选择训练模式"
            options={[
              { label: "数字选图", value: "number-to-image" },
              { label: "图片选数字", value: "image-to-number" },
            ]}
            value={mode}
            onChange={(event) => {
              const parsed = numberMemoryTrainingModeSchema.parse(event.currentTarget.value);
              if (parsed === "number-to-image" || parsed === "image-to-number") {
                setMode(parsed);
                createNext(parsed);
              }
            }}
          />

          <div className="number-choice-prompt">
            {mode === "number-to-image" ? (
              <strong>{formatNumberCode(question.target.number)}</strong>
            ) : (
              <NumberCodeVisual
                number={question.target.number}
                alt={`待识别图像 ${question.target.chinese}`}
                imageSource={question.target.imageSource}
              />
            )}
          </div>

          <div aria-label="答案选项" className="number-choice-options" role="group">
            {question.options.map((option) => (
              <button
                aria-label={
                  mode === "number-to-image"
                    ? `选择图像 ${option.chinese}`
                    : `选择数字 ${formatNumberCode(option.number)}`
                }
                className="number-choice-option"
                disabled={result !== null}
                key={option.number}
                type="button"
                onClick={() => {
                  const correct = option.number === question.target.number;
                  setResult(correct ? "correct" : "incorrect");
                  // Feedback waits for "下一题", so the coach may speak here.
                  reportTrainingEvent({
                    moduleId: "number-memory",
                    type: "answer",
                    correct,
                    waitsForChild: true,
                  });
                }}
              >
                {mode === "number-to-image" ? (
                  <>
                    <NumberCodeVisual
                      number={option.number}
                      compact
                      alt={option.chinese}
                      imageSource={option.imageSource}
                    />
                    <span>{option.chinese}</span>
                  </>
                ) : (
                  <strong>{formatNumberCode(option.number)}</strong>
                )}
              </button>
            ))}
          </div>

          {result ? (
            <div className="number-training-feedback" data-result={result} role="status">
              <strong>{result === "correct" ? "回答正确" : "再观察一下"}</strong>
              <span>
                {formatNumberCode(question.target.number)} · {question.target.chinese}
              </span>
              <Button onClick={() => createNext()}>下一题</Button>
            </div>
          ) : null}
        </CardBody>
      </Card>
    </NumberTrainingFocus>
  );
}
