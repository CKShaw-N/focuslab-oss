// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useState } from "react";

import { SessionEnd } from "@/components/training";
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

/** Questions per round before the end screen. */
const CHOICE_ROUND_SIZE = 10;

export function NumberChoiceTraining({ codes, random = Math.random }: NumberChoiceTrainingProps) {
  const [mode, setMode] = useState<NumberChoiceQuestion["mode"]>("number-to-image");
  const [question, setQuestion] = useState(() => createChoiceQuestion(codes, mode, random));
  const [result, setResult] = useState<ChoiceResult>(null);
  const [round, setRound] = useState({ answered: 0, correct: 0 });
  const roundDone = round.answered >= CHOICE_ROUND_SIZE;

  const createNext = (nextMode = mode) => {
    setQuestion(createChoiceQuestion(codes, nextMode, random));
    setResult(null);
  };

  if (roundDone && result === null) {
    return (
      <SessionEnd
        facts={[
          { label: "答对", value: `${round.correct}/${round.answered}` },
          { label: "正确率", value: `${Math.round((round.correct / round.answered) * 100)}%` },
        ]}
        highlight={
          round.correct === round.answered
            ? "全部认出来了，编码记得很牢！"
            : `认出了 ${round.correct} 个，没认出的多看几眼它的画面。`
        }
        onAgain={() => {
          setRound({ answered: 0, correct: 0 });
          createNext();
        }}
        title="这一轮做完啦！"
        titleId="number-choice-end-title"
      />
    );
  }

  return (
    <NumberTrainingFocus title="选择训练">
      <Card>
        <CardHeader>
          <Badge tone="primary">选择训练</Badge>
          <h2>{mode === "number-to-image" ? "数字选图" : "图片选数字"}</h2>
          <p>
            看数字找画面，或者看画面找数字。第{" "}
            {Math.min(round.answered + (result ? 0 : 1), CHOICE_ROUND_SIZE)} / {CHOICE_ROUND_SIZE}{" "}
            题
          </p>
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
                  setRound((count) => ({
                    answered: count.answered + 1,
                    correct: count.correct + (correct ? 1 : 0),
                  }));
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
              <Button onClick={() => (roundDone ? setResult(null) : createNext())}>
                {roundDone ? "看看这一轮" : "下一题"}
              </Button>
            </div>
          ) : null}
        </CardBody>
      </Card>
    </NumberTrainingFocus>
  );
}
