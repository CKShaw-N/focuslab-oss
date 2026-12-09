import { Badge, Button, Card, CardBody } from "@/components/ui";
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

  return (
    <section aria-labelledby="arithmetic-results-title" className="arithmetic-results">
      <div className="arithmetic-results__hero">
        <Badge tone={accuracy >= 80 ? "success" : "warning"}>
          {completedBy === "time-limit" ? "时间到" : "训练完成"}
        </Badge>
        <h2 id="arithmetic-results-title">这组口算完成了</h2>
        <p role="status">
          答对 {correctCount} 题，答错 {wrongAttempts.length} 题，共作答 {primaryAttempts.length}{" "}
          题。
        </p>
        <p>先看清楚错误原因，再开始下一轮，会比只追求速度更有效。</p>
      </div>
      <div className="arithmetic-results__content">
        {attempts.some((attempt) => attempt.retry) ? (
          <p role="status">
            本次重练：答对 {attempts.filter((attempt) => attempt.retry && attempt.correct).length}{" "}
            题，答错 {attempts.filter((attempt) => attempt.retry && !attempt.correct).length}{" "}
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
        <div className="arithmetic-stats" aria-label="训练统计">
          <Card>
            <CardBody>
              <strong>{accuracy}%</strong>
              <span>正确率</span>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <strong>
                {correctCount}/{primaryAttempts.length}
              </strong>
              <span>答对题数</span>
            </CardBody>
          </Card>
          <Card>
            <CardBody>
              <strong>{(averageMs / 1_000).toFixed(1)}s</strong>
              <span>平均每题</span>
            </CardBody>
          </Card>
        </div>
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
        <div className="arithmetic-results__actions">
          {wrongAttempts.length > 0 ? (
            <p>未巩固错题可在训练设置中继续强化，要马上重练吗？</p>
          ) : null}
          {wrongAttempts.length > 0 ? (
            <Button disabled={disabled} variant="secondary" onClick={onRetryWrong}>
              重练本轮错题
            </Button>
          ) : null}
          <Button disabled={disabled} onClick={onRestart}>
            返回训练设置
          </Button>
        </div>
      </div>
    </section>
  );
}
