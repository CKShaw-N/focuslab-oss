// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { SessionEnd } from "@/components/training";
import { NumberTrainingFocus } from "./number-training-focus";

import { Badge, Button, Card, CardBody, CardHeader, Input, Select } from "@/components/ui";
import {
  NUMBER_SEQUENCE_LENGTHS,
  createSequenceChallenge,
  evaluateSequenceAnswer,
  formatNumberCode,
  numberMemoryTrainingModeSchema,
  numberSequenceLengthSchema,
  type NumberMemoryRandom,
  type NumberSequenceChallenge,
} from "@/modules/number-memory";
import { errorMessage } from "@/lib/error-message";
import { reportTrainingEvent } from "@/features/training-coach";

export interface NumberSequenceTrainingProps {
  readonly random?: NumberMemoryRandom;
}

/** Groups per round before the end screen. */
const SEQUENCE_ROUND_SIZE = 5;

export function NumberSequenceTraining({ random = Math.random }: NumberSequenceTrainingProps) {
  const [direction, setDirection] = useState<NumberSequenceChallenge["direction"]>("forward");
  const [length, setLength] = useState(4);
  const [challenge, setChallenge] = useState(() =>
    createSequenceChallenge(length, direction, random),
  );
  const [memorizing, setMemorizing] = useState(true);
  const [answer, setAnswer] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);
  const [answered, setAnswered] = useState(false);
  const [round, setRound] = useState({ answered: 0, correct: 0, showEnd: false });
  const answerInput = useRef<HTMLInputElement>(null);
  const nextButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!memorizing && !answered) answerInput.current?.focus();
  }, [answered, memorizing]);

  useEffect(() => {
    if (answered) nextButton.current?.focus();
  }, [answered]);

  const createNext = (
    nextLength = length,
    nextDirection: NumberSequenceChallenge["direction"] = direction,
  ) => {
    setChallenge(createSequenceChallenge(nextLength, nextDirection, random));
    setMemorizing(true);
    setAnswer("");
    setFeedback(null);
    setAnswered(false);
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (answered) return;
    try {
      const correct = evaluateSequenceAnswer(answer, challenge);
      // Lock the answer once a verdict is shown, so the revealed answer can't be typed back in.
      setAnswered(true);
      setRound((count) => ({
        ...count,
        answered: count.answered + 1,
        correct: count.correct + (correct ? 1 : 0),
      }));
      reportTrainingEvent({
        moduleId: "number-memory",
        type: "answer",
        correct,
        waitsForChild: true,
      });
      setFeedback(
        correct
          ? "回答正确，顺序完全一致。"
          : `顺序不一致，正确答案是 ${challenge.expected.map(formatNumberCode).join(" ")}。`,
      );
    } catch (error: unknown) {
      setFeedback(errorMessage(error, "数字序列格式无效"));
    }
  };

  if (round.showEnd) {
    return (
      <SessionEnd
        facts={[
          { label: "答对", value: `${round.correct}/${round.answered} 组` },
          { label: "每组", value: `${length} 个数字` },
        ]}
        highlight={
          round.correct === round.answered
            ? "每一组都记对了，可以试试多记几个数字！"
            : `记对了 ${round.correct} 组，先把画面串成小故事再记。`
        }
        onAgain={() => {
          setRound({ answered: 0, correct: 0, showEnd: false });
          createNext();
        }}
        title="这一轮做完啦！"
        titleId="number-sequence-end-title"
      />
    );
  }

  return (
    <NumberTrainingFocus title="连续数字训练">
      <Card>
        <CardHeader>
          <Badge tone="primary">连续数字</Badge>
          <h2>{direction === "forward" ? "顺序回忆" : "倒序回忆"}</h2>
          <p>记住连续出现的两位数字，然后按指定方向输入。</p>
        </CardHeader>
        <CardBody>
          <div className="number-sequence-settings">
            <Select
              label="回忆方向"
              options={[
                { label: "顺序回忆", value: "sequence-forward" },
                { label: "倒序回忆", value: "sequence-reverse" },
              ]}
              value={`sequence-${direction}`}
              onChange={(event) => {
                const parsed = numberMemoryTrainingModeSchema.parse(event.currentTarget.value);
                const nextDirection = parsed === "sequence-reverse" ? "reverse" : "forward";
                setDirection(nextDirection);
                createNext(length, nextDirection);
              }}
            />
            <Select
              label="数字数量"
              options={NUMBER_SEQUENCE_LENGTHS.map((value) => ({
                label: `${value} 个`,
                value: String(value),
              }))}
              value={String(length)}
              onChange={(event) => {
                const nextLength = numberSequenceLengthSchema.parse(event.currentTarget.value);
                setLength(nextLength);
                createNext(nextLength, direction);
              }}
            />
          </div>

          {memorizing ? (
            <div className="number-sequence-memorize">
              <div
                aria-label="待记忆数字序列"
                className="number-sequence-values"
                data-sequence={challenge.values.map(formatNumberCode).join(" ")}
                role="group"
              >
                {challenge.values.map((value, index) => (
                  <strong key={`${index}-${value}`}>{formatNumberCode(value)}</strong>
                ))}
              </div>
              <Button onClick={() => setMemorizing(false)}>开始回忆</Button>
            </div>
          ) : (
            <form className="number-sequence-answer" onSubmit={submit}>
              <Input
                ref={answerInput}
                autoComplete="off"
                disabled={answered}
                label={direction === "forward" ? "按顺序输入" : "按倒序输入"}
                placeholder="例如：01 22 99"
                value={answer}
                onChange={(event) => setAnswer(event.currentTarget.value)}
              />
              <Button disabled={answered} type="submit">
                检查答案
              </Button>
            </form>
          )}

          {feedback ? (
            <div className="number-training-feedback" role="status">
              <strong>{feedback}</strong>
              <Button
                ref={nextButton}
                variant="secondary"
                onClick={() =>
                  round.answered >= SEQUENCE_ROUND_SIZE
                    ? setRound((count) => ({ ...count, showEnd: true }))
                    : createNext()
                }
              >
                {round.answered >= SEQUENCE_ROUND_SIZE ? "看看这一轮" : "下一组"}
              </Button>
            </div>
          ) : null}
        </CardBody>
      </Card>
    </NumberTrainingFocus>
  );
}
