// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { SessionEnd } from "@/components/training";
import { Button, Card, CardBody } from "@/components/ui";
import type { ArithmeticAttempt } from "@/modules/arithmetic";

export interface ArithmeticResultsProps {
  readonly disabled?: boolean;
  readonly attempts: readonly ArithmeticAttempt[];
  readonly completedBy: "questions-complete" | "time-limit";
  readonly onRestart: () => void;
  readonly onRetryWrong: () => void;
}

function answerText(value: number, remainder: number | null): string {
  return remainder === null ? String(value) : `${value} 余 ${remainder}`;
}

export function ArithmeticResults({
  disabled = false,
  attempts,
  completedBy,
  onRestart,
  onRetryWrong,
}: ArithmeticResultsProps) {
  const primaryAttempts = attempts.filter((attempt) => !attempt.retry);
  const correctCount = primaryAttempts.filter((attempt) => attempt.correct).length;
  const accuracy =
    primaryAttempts.length === 0 ? 0 : Math.round((correctCount / primaryAttempts.length) * 100);
  const averageMs =
    attempts.length === 0
      ? 0
      : Math.round(
          attempts.reduce((sum, attempt) => sum + attempt.durationMs, 0) / attempts.length,
        );
  const wrongAttempts = primaryAttempts.filter((attempt) => !attempt.correct);

  const cheer =
    accuracy === 100
      ? "全部答对，太厉害了！"
      : accuracy >= 80
        ? "很棒，大部分都对了！"
        : "错的题弄懂了，下次会更好。";
  return (
    <SessionEnd
      againDisabled={disabled}
      details={
        <div className="arithmetic-results">
          <div className="arithmetic-results__content">
            {attempts.some((attempt) => attempt.retry) ? (
              <p role="status">
                本次重练：答对{" "}
                {attempts.filter((attempt) => attempt.retry && attempt.correct).length} 题，答错{" "}
                {attempts.filter((attempt) => attempt.retry && !attempt.correct).length}{" "}
                题。上方为首次作答成绩。
              </p>
            ) : null}
            {attempts.some((attempt) => attempt.note) ? (
              <details>
                <summary>查看本轮草稿笔记</summary>
                {attempts
                  .filter((attempt) => attempt.note)
                  .map((attempt, index) => (
                    <p className="arithmetic-saved-note" key={`${attempt.question.id}-${index}`}>
                      {attempt.question.prompt}：{attempt.note}
                    </p>
                  ))}
              </details>
            ) : null}
            <Card>
              <CardBody>
                <div className="arithmetic-results__heading">
                  <h3>错题列表</h3>
                  <span>
                    {wrongAttempts.length === 0 ? "全部正确" : `${wrongAttempts.length} 道待巩固`}
                  </span>
                </div>
                {wrongAttempts.length === 0 ? (
                  <p className="arithmetic-message">太棒了，这一轮没有错题。</p>
                ) : (
                  <ol className="arithmetic-wrong-list">
                    {wrongAttempts.map((attempt) => (
                      <li key={attempt.question.id}>
                        <div>
                          <strong>{attempt.question.prompt}</strong>
                          <span>
                            你的答案：
                            {answerText(
                              attempt.submittedAnswer.value,
                              attempt.submittedAnswer.remainder,
                            )}
                          </span>
                          <span>解题提示：{attempt.question.hint}</span>
                          {attempt.note ? (
                            <span className="arithmetic-saved-note">草稿：{attempt.note}</span>
                          ) : null}
                        </div>
                        <div>
                          <span>正确答案</span>
                          <strong>
                            {answerText(
                              attempt.question.answer.value,
                              attempt.question.answer.remainder,
                            )}
                          </strong>
                        </div>
                        <time>{(attempt.durationMs / 1_000).toFixed(1)} 秒</time>
                      </li>
                    ))}
                  </ol>
                )}
              </CardBody>
            </Card>
          </div>
        </div>
      }
      extraAction={
        wrongAttempts.length > 0 ? (
          <Button disabled={disabled} size="sm" variant="quiet" onClick={onRetryWrong}>
            重练本轮错题
          </Button>
        ) : null
      }
      facts={[
        { label: "正确率", value: `${accuracy}%` },
        { label: "答对", value: `${correctCount}/${primaryAttempts.length}` },
        { label: "平均每题", value: `${(averageMs / 1_000).toFixed(1)}s` },
      ]}
      highlight={
        <>
          <span role="status">
            答对 {correctCount} 题，答错 {wrongAttempts.length} 题，共作答 {primaryAttempts.length}{" "}
            题。
          </span>{" "}
          {completedBy === "time-limit" ? <span>时间到</span> : null}
          {cheer}
        </>
      }
      onAgain={onRestart}
      title="这组心算完成了"
      titleId="arithmetic-results-title"
    />
  );
}
