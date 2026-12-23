// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { createPortal } from "react-dom";
import { useTrainingFocus } from "@/features/training-focus/use-training-focus";
import { useEffect, useEffectEvent, useRef, useState, type FormEvent } from "react";

import { FocusBar, FocusDrawer, TrainingPageHeader } from "@/components/training";
import { Badge, Button, Card, CardBody, Icon, Input, LoadingState } from "@/components/ui";
import {
  arithmeticAnswerInputSchema,
  createArithmeticDifficultyState,
  generateArithmeticQuestion,
  isArithmeticAnswerCorrect,
  updateArithmeticDifficulty,
  type ArithmeticAttempt,
  type ArithmeticDifficultyState,
  type ArithmeticQuestion,
  type ArithmeticRandom,
  type ArithmeticRepository,
  type ArithmeticSettings,
} from "@/modules/arithmetic";

import { ArithmeticResults } from "./arithmetic-results";
import { ArithmeticSettingsForm } from "./arithmetic-settings";
import { useArithmeticRepository } from "./use-arithmetic-repository";
import {
  loadArithmeticDraft,
  saveArithmeticDraft,
  removeArithmeticDraft,
  downloadArithmeticDraft,
  ARITHMETIC_DRAFT_KEY,
  ArithmeticDraftConflictError,
  assertArithmeticDraftUnchanged,
  readArithmeticDraftText,
  type ArithmeticDraft,
} from "@/services/arithmetic/arithmetic-draft";
import { reportTrainingEvent } from "@/features/training-coach";

export interface ArithmeticTrainerProps {
  readonly createId?: () => string;
  readonly now?: () => number;
  readonly random?: ArithmeticRandom;
  readonly repository?: ArithmeticRepository;
}

type TrainingPhase = "settings" | "training" | "results";

interface QueuedQuestion {
  readonly question: ArithmeticQuestion;
  readonly retry: boolean;
}

export function ArithmeticTrainer({
  createId = () => globalThis.crypto.randomUUID(),
  now = Date.now,
  random = Math.random,
  repository,
}: ArithmeticTrainerProps) {
  const { actions, busy, error, snapshot } = useArithmeticRepository(repository);
  const [phase, setPhase] = useState<TrainingPhase>("settings");
  const surfaceRef = useRef<HTMLElement | null>(null);
  const answerInputRef = useRef<HTMLInputElement | null>(null);
  const focusMode = phase === "training";
  useTrainingFocus(focusMode, surfaceRef);
  const [settings, setSettings] = useState<ArithmeticSettings | null>(null);
  const [current, setCurrent] = useState<QueuedQuestion | null>(null);
  const [difficulty, setDifficulty] = useState<ArithmeticDifficultyState | null>(null);
  const [attempts, setAttempts] = useState<ArithmeticAttempt[]>([]);
  const [wrongQuestions, setWrongQuestions] = useState<ArithmeticQuestion[]>([]);
  const [retryQueue, setRetryQueue] = useState<ArithmeticQuestion[]>([]);
  const [baseAnswered, setBaseAnswered] = useState(0);
  const [value, setValue] = useState("");
  const [note, setNote] = useState("");
  const [reinforcementQueue, setReinforcementQueue] = useState<ArithmeticQuestion[]>([]);
  const sessionIdRef = useRef("");
  const [remainder, setRemainder] = useState("");
  const [answerError, setAnswerError] = useState<string | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number | null>(null);
  const [completedBy, setCompletedBy] = useState<"questions-complete" | "time-limit">(
    "questions-complete",
  );
  const startedAtRef = useRef(0);
  const questionStartedAtRef = useRef(0);
  const [savedDraft, setSavedDraft] = useState<ArithmeticDraft | null>(null);
  const [draftMessage, setDraftMessage] = useState("");
  const [draftBlocked, setDraftBlocked] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const expectedDraftRef = useRef<string | null>(null);
  const conflictRef = useRef(false);
  const [draftConflict, setDraftConflict] = useState(false);
  const currentQuestionId = current?.question.id ?? null;

  // Put the cursor in the answer box for every new question, so the child can type straight away.
  useEffect(() => {
    if (phase === "training" && currentQuestionId) answerInputRef.current?.focus();
  }, [currentQuestionId, phase]);

  function markDraftConflict() {
    conflictRef.current = true;
    setDraftConflict(true);
  }

  function checkDraftOwner(): boolean {
    if (conflictRef.current) return false;
    try {
      assertArithmeticDraftUnchanged(expectedDraftRef.current);
      return true;
    } catch (error) {
      if (error instanceof ArithmeticDraftConflictError) markDraftConflict();
      else setDraftMessage("无法检查本机进度，请检查浏览器存储权限后重试。");
      return false;
    }
  }

  function clearOwnedDraft() {
    if (!checkDraftOwner()) throw new ArithmeticDraftConflictError();
    removeArithmeticDraft();
    expectedDraftRef.current = null;
  }

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve().then(() => {
      if (cancelled) return;
      try {
        expectedDraftRef.current = readArithmeticDraftText();
        setSavedDraft(loadArithmeticDraft());
      } catch {
        setDraftBlocked(true);
        setDraftMessage(
          "无法读取上次进度，原数据已保留。可下载原始备份后清除恢复记录，已保存成绩不受影响。",
        );
      }
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const changed = (event: StorageEvent) => {
      if (event.storageArea !== window.localStorage) return;
      if (event.key !== null && event.key !== ARITHMETIC_DRAFT_KEY) return;
      try {
        if (readArithmeticDraftText() !== expectedDraftRef.current) markDraftConflict();
      } catch {
        markDraftConflict();
      }
    };
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);

  useEffect(() => {
    if (
      phase !== "training" ||
      !settings ||
      !current ||
      !difficulty ||
      draftBlocked ||
      draftConflict
    )
      return;
    const persist = () => {
      try {
        assertArithmeticDraftUnchanged(expectedDraftRef.current);
        expectedDraftRef.current = saveArithmeticDraft({
          version: 1,
          sessionId: sessionIdRef.current,
          startedAt: startedAtRef.current,
          settings,
          current,
          difficulty,
          attempts,
          wrongQuestions,
          retryQueue,
          reinforcementQueue,
          baseAnswered,
          value,
          remainder,
          note,
          remainingSeconds,
        });
        setDraftMessage("进度与草稿已保存到本机");
      } catch (error) {
        if (error instanceof ArithmeticDraftConflictError) {
          markDraftConflict();
          return;
        }
        setDraftMessage("保存失败：请勿刷新或关闭页面，可腾出存储空间后继续输入以重试。");
      }
    };
    persist();
  }, [
    phase,
    settings,
    current,
    difficulty,
    attempts,
    wrongQuestions,
    retryQueue,
    reinforcementQueue,
    baseAnswered,
    value,
    remainder,
    note,
    remainingSeconds,
    draftBlocked,
    draftConflict,
  ]);

  const resume = () => {
    if (!savedDraft || !checkDraftOwner()) return;
    sessionIdRef.current = savedDraft.sessionId;
    startedAtRef.current = savedDraft.startedAt;
    questionStartedAtRef.current = now();
    setSettings(savedDraft.settings);
    setCurrent(savedDraft.current);
    setDifficulty(savedDraft.difficulty);
    setAttempts(savedDraft.attempts);
    setWrongQuestions(savedDraft.wrongQuestions);
    setRetryQueue(savedDraft.retryQueue);
    setReinforcementQueue(savedDraft.reinforcementQueue);
    setBaseAnswered(savedDraft.baseAnswered);
    setValue(savedDraft.value);
    setRemainder(savedDraft.remainder);
    setNote(savedDraft.note);
    setRemainingSeconds(savedDraft.remainingSeconds);
    setSavedDraft(null);
    setPhase("training");
  };

  const nextQuestion = (
    activeSettings: ArithmeticSettings,
    activeDifficulty: ArithmeticDifficultyState,
  ): QueuedQuestion => ({
    question: generateArithmeticQuestion({
      settings: activeSettings,
      difficulty: activeDifficulty.level,
      random,
      createId,
    }),
    retry: false,
  });

  const complete = (
    reason: "questions-complete" | "time-limit",
    finalAttempts: readonly ArithmeticAttempt[],
    finalDifficulty: ArithmeticDifficultyState,
  ) => {
    if (!settings || !checkDraftOwner()) return;
    setCompletedBy(reason);
    setPhase("results");
    reportTrainingEvent({ moduleId: "arithmetic", type: "round-end" });
    setRemainingSeconds(null);
    setDraftMessage("");
    setSaveFailed(false);
    void actions
      .saveRecord({
        id: sessionIdRef.current,
        startedAt: new Date(startedAtRef.current).toISOString(),
        completedAt: new Date(now()).toISOString(),
        settings,
        attempts: finalAttempts,
        completedBy: reason,
        finalDifficulty: finalDifficulty.level,
      })
      .then((saved) => {
        if (!saved) {
          setSaveFailed(true);
          return;
        }
        try {
          clearOwnedDraft();
          setSavedDraft(null);
          setDraftMessage("");
        } catch {
          setDraftMessage("成绩已保存，但旧进度清理失败。");
        }
      });
  };

  const tick = useEffectEvent(() => {
    if (conflictRef.current) return;
    if (remainingSeconds === null) return;
    if (remainingSeconds <= 1) {
      if (difficulty) complete("time-limit", attempts, difficulty);
    } else {
      setRemainingSeconds(remainingSeconds - 1);
    }
  });
  const timed = remainingSeconds !== null;
  useEffect(() => {
    if (phase !== "training" || !timed) return;
    const timer = window.setInterval(() => tick(), 1000);
    return () => window.clearInterval(timer);
  }, [phase, timed]);

  const start = (nextSettings: ArithmeticSettings, persistSettings = true) => {
    if (!checkDraftOwner()) return;
    const nextDifficulty = createArithmeticDifficultyState(nextSettings.startingDifficulty);
    const timestamp = now();
    sessionIdRef.current = createId();
    setNote("");
    setReinforcementQueue([]);
    setSettings(nextSettings);
    setDifficulty(nextDifficulty);
    setAttempts([]);
    setWrongQuestions([]);
    setRetryQueue([]);
    setBaseAnswered(0);
    setValue("");
    setRemainder("");
    setAnswerError(null);
    setRemainingSeconds(nextSettings.timeLimitSeconds === 0 ? null : nextSettings.timeLimitSeconds);
    startedAtRef.current = timestamp;
    questionStartedAtRef.current = timestamp;
    setCurrent(nextQuestion(nextSettings, nextDifficulty));
    setPhase("training");
    reportTrainingEvent({ moduleId: "arithmetic", type: "round-start" });
    if (persistSettings) void actions.saveSettings(nextSettings);
  };

  const showQuestion = (next: QueuedQuestion) => {
    setCurrent(next);
    setValue("");
    setRemainder("");
    setAnswerError(null);
    questionStartedAtRef.current = now();
  };

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!current || !settings || !difficulty || !checkDraftOwner()) return;
    const expectsRemainder = current.question.answer.remainder !== null;
    const parsed = arithmeticAnswerInputSchema.safeParse({
      value,
      // An exact division has remainder 0, so an empty remainder box counts as 0.
      remainder: expectsRemainder ? remainder.trim() || "0" : "",
    });
    if (!parsed.success) {
      setAnswerError(parsed.error.issues[0]?.message ?? "请输入有效答案");
      return;
    }
    const correct = isArithmeticAnswerCorrect(current.question.answer, parsed.data);
    const attempt: ArithmeticAttempt = {
      question: current.question,
      submittedAnswer: parsed.data,
      correct,
      durationMs: Math.max(0, Math.round(now() - questionStartedAtRef.current)),
      answeredAt: new Date(now()).toISOString(),
      retry: current.retry,
      note,
    };
    const nextAttempts = [...attempts, attempt];
    const nextDifficulty = updateArithmeticDifficulty(difficulty, correct);
    const nextWrong =
      !current.retry && !correct ? [...wrongQuestions, current.question] : wrongQuestions;
    setAttempts(nextAttempts);
    setDifficulty(nextDifficulty);
    setWrongQuestions(nextWrong);
    // The next question appears straight away, so the coach only shows a short note here.
    reportTrainingEvent({ moduleId: "arithmetic", type: "answer", correct, waitsForChild: false });

    if (current.retry) {
      const nextRetryQueue = retryQueue.slice(1);
      setRetryQueue(nextRetryQueue);
      if (nextRetryQueue[0]) {
        showQuestion({ question: nextRetryQueue[0], retry: true });
      } else {
        // Retrying wrong answers re-saves the same round, so keep how it originally ended.
        complete(completedBy, nextAttempts, nextDifficulty);
      }
      return;
    }

    const nextBaseAnswered = baseAnswered + 1;
    setBaseAnswered(nextBaseAnswered);
    if (nextBaseAnswered < settings.questionCount) {
      const reinforced = reinforcementQueue[nextBaseAnswered];
      showQuestion(
        reinforced
          ? { question: reinforced, retry: false }
          : nextQuestion(settings, nextDifficulty),
      );
      return;
    }
    complete("questions-complete", nextAttempts, nextDifficulty);
  };

  const retryWrong = () => {
    if (!settings || wrongQuestions.length === 0 || !checkDraftOwner()) return;
    setAttempts((previous) => previous.filter((attempt) => !attempt.retry));
    setRetryQueue(wrongQuestions);
    setValue("");
    setRemainder("");
    setAnswerError(null);
    questionStartedAtRef.current = now();
    setCurrent({ question: wrongQuestions[0] as ArithmeticQuestion, retry: true });
    setRemainingSeconds(null);
    setPhase("training");
  };

  if (!snapshot) {
    return error ? (
      <p className="arithmetic-message arithmetic-message--error" role="alert">
        {error}
      </p>
    ) : (
      <LoadingState label="正在准备心算训练" />
    );
  }

  const unresolved = new Map<string, ArithmeticQuestion>();
  for (const attempt of snapshot.records
    .flatMap((record) => record.attempts)
    .sort((left, right) => left.answeredAt.localeCompare(right.answeredAt))) {
    if (attempt.correct) unresolved.delete(attempt.question.prompt);
    else unresolved.set(attempt.question.prompt, attempt.question);
  }
  const reinforce = () => {
    if (!checkDraftOwner()) return;
    const questions = [...unresolved.values()].slice(0, 100);
    if (!questions[0]) return;
    // Reinforcement uses its own question count and no time limit; the child's saved settings stay as they are.
    start({ ...snapshot.settings, questionCount: questions.length, timeLimitSeconds: 0 }, false);
    setReinforcementQueue(questions);
    setCurrent({ question: questions[0], retry: false });
  };

  const pauseAndReturn = () => {
    if (!checkDraftOwner()) return;
    try {
      const draft = loadArithmeticDraft();
      if (
        !draft ||
        draft.sessionId !== sessionIdRef.current ||
        draft.note !== note ||
        draft.value !== value ||
        draft.remainder !== remainder ||
        draft.attempts.length !== attempts.length
      ) {
        setDraftMessage("最新进度尚未保存，请保持页面打开并重试。");
        return;
      }
      setSavedDraft(draft);
      setPhase("settings");
    } catch {
      setDraftMessage("无法读取已保存进度，请保持页面打开并重试。");
    }
  };

  const view = (
    <section
      aria-labelledby="arithmetic-title"
      className="arithmetic-app training-page"
      ref={surfaceRef}
      tabIndex={-1}
      data-focus-mode={focusMode ? "true" : "false"}
      role={focusMode ? "dialog" : undefined}
      aria-modal={focusMode ? true : undefined}
    >
      <TrainingPageHeader
        description="先算准，再弄懂错在哪，然后一点点提高速度和难度。"
        eyebrow="自适应练习"
        hidden={focusMode}
        icon="calculator"
        title="心算训练"
        {...(focusMode ? {} : { titleId: "arithmetic-title" })}
      />
      {focusMode ? (
        <FocusBar
          summary={
            current && settings && difficulty ? (
              <>
                <span className="focus-bar__key">
                  {current.retry ? (
                    <>
                      重练{" "}
                      <strong>
                        {Math.max(1, wrongQuestions.length - retryQueue.length + 1)}/
                        {wrongQuestions.length}
                      </strong>
                    </>
                  ) : (
                    <>
                      第{" "}
                      <strong>
                        {Math.min(baseAnswered + 1, settings.questionCount)}/
                        {settings.questionCount}
                      </strong>{" "}
                      题
                    </>
                  )}
                </span>
                {remainingSeconds === null ? null : (
                  <span>
                    剩 <strong>{remainingSeconds}</strong> 秒
                  </span>
                )}
                <span>难度 {difficulty.level}/5</span>
              </>
            ) : null
          }
          title="心算专注训练"
          titleId="arithmetic-title"
        >
          <Button variant="secondary" disabled={draftConflict} onClick={pauseAndReturn}>
            <Icon name="pause" />
            暂停并返回设置
          </Button>
        </FocusBar>
      ) : null}
      {error ? (
        <p className="arithmetic-message arithmetic-message--error" role="alert">
          {error}
        </p>
      ) : null}
      {draftMessage ? <p className={focusMode ? "sr-only" : undefined}>{draftMessage}</p> : null}
      {draftConflict ? (
        <Card>
          <CardBody>
            <h2>另一个页面已更改心算进度</h2>
            <p role="alert">
              此页已暂停，不会继续覆盖或清除另一页的草稿。请先复制下面的笔记，再刷新本页以读取最新进度；未保存的作答不会合并。
            </p>
            <label htmlFor="conflict-note">此页草稿笔记（可复制）</label>
            <textarea id="conflict-note" value={note} readOnly />
          </CardBody>
        </Card>
      ) : null}
      <fieldset className="training-stack" disabled={draftConflict}>
        {saveFailed && difficulty ? (
          <div role="alert">
            成绩保存失败，请保持页面打开并重试。
            <Button disabled={busy} onClick={() => complete(completedBy, attempts, difficulty)}>
              重试保存成绩
            </Button>
          </div>
        ) : null}
        {phase === "settings" ? (
          <>
            {draftBlocked ? (
              <Card>
                <CardBody>
                  <h2>处理无法读取的恢复记录</h2>
                  <p>
                    备份可能包含私人笔记，请妥善保管。下载后请确认文件已保存；备份不会自动修复记录。
                  </p>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      try {
                        downloadArithmeticDraft();
                        setDraftMessage("已发起备份下载，请确认文件已保存后再清除恢复记录。");
                      } catch {
                        setDraftMessage("无法下载备份，原记录未改动。请检查浏览器存储权限后重试。");
                      }
                    }}
                  >
                    下载恢复记录备份
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      if (
                        !window.confirm(
                          "确定清除无法读取的恢复记录？未完成训练与草稿将丢失，请先确认备份已保存。已保存成绩不会删除。",
                        )
                      )
                        return;
                      try {
                        clearOwnedDraft();
                        setSavedDraft(null);
                        setDraftBlocked(false);
                        setDraftMessage("恢复记录已清除，可以开始新训练。已保存成绩保持不变。");
                      } catch {
                        setDraftMessage(
                          "无法清除恢复记录，原数据已保留。请检查浏览器存储权限后重试。",
                        );
                      }
                    }}
                  >
                    清除无法读取的恢复记录
                  </Button>
                </CardBody>
              </Card>
            ) : null}
            {savedDraft ? (
              <Card>
                <CardBody>
                  <h2>发现未完成的心算训练</h2>
                  <p>可恢复题目、已提交答案和草稿。离开页面期间暂停计时，恢复后当前题重新计时。</p>
                  <Button onClick={resume}>恢复上次训练</Button>
                  <Button
                    variant="secondary"
                    onClick={() => {
                      if (!window.confirm("确定放弃上次未完成训练及草稿？")) return;
                      try {
                        clearOwnedDraft();
                        setSavedDraft(null);
                      } catch {
                        setDraftMessage("无法清除进度，请重试。");
                      }
                    }}
                  >
                    放弃上次训练
                  </Button>
                </CardBody>
              </Card>
            ) : null}
            <ArithmeticSettingsForm
              busy={busy || Boolean(savedDraft) || draftBlocked}
              initialSettings={snapshot.settings}
              recordCount={snapshot.records.length}
              onStart={start}
            />
            {unresolved.size > 0 ? (
              <section className="training-row" aria-labelledby="arithmetic-reinforce-title">
                <div>
                  <h2 id="arithmetic-reinforce-title">错题强化</h2>
                  <p>还有 {unresolved.size} 道错题待巩固，答对后会移出列表。</p>
                </div>
                <Button
                  variant="secondary"
                  disabled={busy || Boolean(savedDraft) || draftBlocked}
                  onClick={reinforce}
                >
                  开始错题强化
                </Button>
              </section>
            ) : null}
          </>
        ) : null}
        {phase === "training" && current && settings && difficulty ? (
          <div className="arithmetic-training">
            <div className="arithmetic-workspace">
              <Card className="arithmetic-question-card">
                <CardBody>
                  {current.retry ? <Badge tone="warning">错题重练</Badge> : null}
                  <p className="arithmetic-question" aria-live="polite">
                    {current.question.prompt}
                  </p>
                  {settings.showHints ? (
                    <p className="arithmetic-hint">提示：{current.question.hint}</p>
                  ) : null}
                  <form className="arithmetic-answer-form" onSubmit={submit}>
                    <Input
                      ref={answerInputRef}
                      autoComplete="off"
                      // iOS numeric keyboards have no minus key, so allow the full keyboard when negatives are possible.
                      inputMode={settings.allowNegativeResults ? "text" : "numeric"}
                      label="你的答案"
                      placeholder="写下答案"
                      value={value}
                      onChange={(event) => setValue(event.target.value)}
                    />
                    {current.question.answer.remainder !== null ? (
                      <Input
                        autoComplete="off"
                        inputMode="numeric"
                        label="余数"
                        min={0}
                        placeholder="整除可留空"
                        value={remainder}
                        onChange={(event) => setRemainder(event.target.value)}
                      />
                    ) : null}
                    {answerError ? (
                      <p className="arithmetic-message arithmetic-message--error" role="alert">
                        {answerError}
                      </p>
                    ) : null}
                    <Button size="lg" type="submit">
                      提交答案<span className="keyboard-hint">（Enter）</span>
                    </Button>
                  </form>
                </CardBody>
              </Card>
              <aside className="arithmetic-notes" aria-label="心算草稿">
                <FocusDrawer
                  defaultOpen={note.length > 0}
                  label={note ? `草稿（${note.length} 字）` : "草稿"}
                >
                  <label htmlFor="arithmetic-note">草稿笔记</label>
                  <textarea
                    id="arithmetic-note"
                    maxLength={2000}
                    rows={6}
                    value={note}
                    placeholder="例如：25 × 25，先算 25 × 20 = 500"
                    onChange={(event) => setNote(event.target.value)}
                  />
                  <div className="arithmetic-notes__foot">
                    <span>换题会保留草稿</span>
                    <Button size="sm" variant="quiet" onClick={() => setNote("")}>
                      清空草稿
                    </Button>
                  </div>
                </FocusDrawer>
              </aside>
            </div>
          </div>
        ) : null}
        {phase === "results" ? (
          <ArithmeticResults
            attempts={attempts}
            completedBy={completedBy}
            onRestart={() => setPhase("settings")}
            onRetryWrong={retryWrong}
            disabled={busy || saveFailed}
          />
        ) : null}
      </fieldset>
    </section>
  );
  return focusMode ? createPortal(view, document.body) : view;
}
