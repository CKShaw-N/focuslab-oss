"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui";
import { PixelModuleArt } from "@/components/training/pixel-module-art";
import {
  answerMatches,
  lessons,
  loadLanguageHistory,
  saveLanguageRecord,
  type LanguageRecord,
} from "@/modules/language-learning/learning";
import { useChildTrainingPermission } from "@/features/child-home/child-training-permission-context";
import { evaluateTrainingAccess } from "@/permissions";
import { loadCustomLessons, type CustomLesson } from "@/modules/language-learning/custom-lessons";

export function LanguageLearningApp() {
  const policy = useChildTrainingPermission();
  const [lessonIndex, setLessonIndex] = useState(0);
  const [stage, setStage] = useState<"library" | "study" | "quiz" | "results">("library");
  const [queue, setQueue] = useState<number[]>([0, 1, 2]);
  const [position, setPosition] = useState(0);
  const [answer, setAnswer] = useState("");
  const [attempts, setAttempts] = useState<LanguageRecord["attempts"]>([]);
  const [feedback, setFeedback] = useState<boolean | null>(null);
  const [history, setHistory] = useState<LanguageRecord[]>([]);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");
  const [startedAt, setStartedAt] = useState(0);
  const [tick, setTick] = useState(0);
  const [result, setResult] = useState<LanguageRecord | null>(null);
  const [saved, setSaved] = useState(false);
  const [customLessons, setCustomLessons] = useState<CustomLesson[]>([]);
  const [search, setSearch] = useState("");
  const [notice, setNotice] = useState("");
  const allLessons = [...lessons, ...customLessons];
  const lesson = allLessons[lessonIndex] ?? lessons[0];
  const itemIndex = queue[position] ?? 0;
  const item = lesson.items[itemIndex] ?? lessons[0].items[0];
  const active = stage === "study" || stage === "quiz";
  const seconds = startedAt ? Math.max(0, Math.floor((tick - startedAt) / 1000)) : 0;
  const matchingLessons = allLessons
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) =>
      `${entry.title}\n${entry.items.map((word) => `${word.expression} ${word.meaning}`).join("\n")}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
    );
  const unsaved = active || (stage === "results" && !saved);
  useEffect(() => {
    if (!unsaved) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [unsaved]);

  useEffect(() => {
    let cancelled = false;
    void Promise.resolve()
      .then(() => ({
        ...loadLanguageHistory(localStorage),
        courses: loadCustomLessons(localStorage),
      }))
      .then((loaded) => {
        if (!cancelled) {
          setHistory(loaded.records);
          setCustomLessons(loaded.courses);
          setReady(true);
        }
      })
      .catch(() => {
        if (!cancelled) setError("无法读取学习记录。原数据未修改，请保留浏览器数据并联系监护人。");
      });
    return () => {
      cancelled = true;
    };
  }, []);
  useEffect(() => {
    if (!active) return;
    const timer = window.setInterval(() => setTick(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [active]);

  function accessAllowed(now: number) {
    if (!policy) return true;
    const usedSeconds = history
      .filter((r) => new Date(r.completedAt).toDateString() === new Date(now).toDateString())
      .reduce((sum, r) => sum + r.seconds, 0);
    const elapsed = active && startedAt ? Math.max(0, (now - startedAt) / 1000) : 0;
    return (
      elapsed < policy.sessionMinutes * 60 &&
      evaluateTrainingAccess(policy, {
        moduleId: "language-learning",
        nowMs: now,
        usedTodayMinutes: (usedSeconds + elapsed) / 60,
      }).allowed
    );
  }
  const blocked = active && !accessAllowed(tick);

  function start(
    indices: number[] = lesson.items.map((_, index) => index),
    targetLessonIndex = lessonIndex,
  ) {
    if (!accessAllowed(Date.now())) {
      setError("当前不在允许训练时间内，或今日时长已用完。");
      return;
    }
    setLessonIndex(targetLessonIndex);
    setQueue(indices);
    setPosition(0);
    setAttempts([]);
    setAnswer("");
    setFeedback(null);
    setResult(null);
    setSaved(false);
    setStartedAt(Date.now());
    setTick(Date.now());
    setStage("study");
    setError("");
    setNotice("");
  }
  function submit() {
    if (feedback !== null || !answer.trim() || !accessAllowed(Date.now())) return;
    const correct = answerMatches(answer, item.answers);
    setAttempts([...attempts, { itemIndex, answer: answer.trim(), correct }]);
    setFeedback(correct);
  }
  function next() {
    if (feedback === null || !accessAllowed(Date.now())) return;
    if (position + 1 < queue.length) {
      setPosition(position + 1);
      setAnswer("");
      setFeedback(null);
    } else {
      setResult({
        id: crypto.randomUUID(),
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        completedAt: new Date().toISOString(),
        seconds: Math.min(86400, Math.max(0, Math.floor((Date.now() - startedAt) / 1000))),
        attempts,
      });
      setStage("results");
    }
  }
  function save() {
    if (!result) return;
    try {
      setHistory(saveLanguageRecord(localStorage, result).records);
      setSaved(true);
      setError("");
    } catch {
      setError("保存失败，当前结果仍在页面中。请重试，或复制下方结果备份；不要清除浏览器数据。");
    }
  }
  const wrong = attempts.filter((entry) => !entry.correct).map((entry) => entry.itemIndex);

  return (
    <section className="language-app" aria-labelledby="language-title">
      <header className="language-header">
        <div>
          <p>英语入门 · 本地学习</p>
          <h1 id="language-title">语言学习</h1>
          <p>先学词句，再回忆作答；大小写和句末标点不影响评分。</p>
        </div>
        <Link
          href="/child"
          onClick={(event) => {
            if (unsaved && !window.confirm("离开会丢失当前未保存的练习或结果。确认返回学习首页？"))
              event.preventDefault();
          }}
        >
          返回学习首页
        </Link>
      </header>
      <p className="language-notice">
        记录仅保存在此浏览器，不会云同步。包含两组英语入门内容及监护人从 AI
        聊天创建的课程。暂不含语音评分；刷新会丢失未保存的练习。自定义课程按参考答案匹配，不是 AI
        语义评分。
      </p>
      {error && <p role="alert">{error}</p>}
      {blocked && (
        <p role="alert">已达到训练时限或离开允许时段。请休息并返回学习首页；不会继续计分。</p>
      )}
      {stage === "library" && (
        <div className="language-layout">
          <div className="language-panel">
            <h2>选择课程</h2>
            <label>
              搜索课程或词句
              <input
                type="search"
                maxLength={100}
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            {search.trim() && <p>找到 {matchingLessons.length} 个课程。当前选择不会自动改变。</p>}
            <label>
              课程
              <select value={lessonIndex} onChange={(e) => setLessonIndex(Number(e.target.value))}>
                {!matchingLessons.some((candidate) => candidate.index === lessonIndex) && (
                  <option value={lessonIndex}>
                    {lesson.title} · {lesson.items.length} 个词句（当前选择）
                  </option>
                )}
                {matchingLessons.map(({ entry, index }) => (
                  <option key={entry.id} value={index}>
                    {entry.title} · {entry.items.length} 个词句
                  </option>
                ))}
              </select>
            </label>
            <p>学习 → 回忆作答 → 查看结果 → 错题重练</p>
            <Button disabled={!ready} onClick={() => start()}>
              开始学习
            </Button>
            {notice && <p role="status">{notice}</p>}
          </div>
          <PixelModuleArt moduleId="language-learning" className="language-art" />
        </div>
      )}
      {active && (
        <div className="language-panel">
          <p>
            {lesson.title} · {position + 1} / {queue.length} · {seconds} 秒
          </p>
          {stage === "study" ? (
            <>
              <h2 lang="en">{item.expression}</h2>
              <p>{item.meaning}</p>
              <p lang="en">{item.example}</p>
              <Button
                disabled={blocked}
                onClick={() => {
                  if (!accessAllowed(Date.now())) return;
                  if (position + 1 < queue.length) setPosition(position + 1);
                  else {
                    setPosition(0);
                    setStage("quiz");
                  }
                }}
              >
                {position + 1 < queue.length ? "下一个词句" : "开始回忆"}
              </Button>
            </>
          ) : (
            <>
              <h2>{item.prompt}</h2>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submit();
                }}
              >
                <label>
                  你的答案
                  <input
                    autoComplete="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    maxLength={200}
                    value={answer}
                    disabled={blocked || feedback !== null}
                    onChange={(e) => setAnswer(e.target.value)}
                  />
                </label>
                <Button type="submit" disabled={blocked || !answer.trim() || feedback !== null}>
                  检查答案
                </Button>
              </form>
              {feedback !== null && (
                <div role="status">
                  <p>{feedback ? "回答正确" : "再巩固一下"}</p>
                  <p>
                    参考答案：<span>{item.answers.join(" / ")}</span>
                  </p>
                  <p>按内置答案匹配，其他自然表达可能未被收录。</p>
                  <Button disabled={blocked} onClick={next}>
                    {position + 1 < queue.length ? "下一题" : "查看结果"}
                  </Button>
                </div>
              )}
            </>
          )}
          <Button
            variant="ghost"
            onClick={() => {
              if (!window.confirm("结束本轮练习并返回课程？未完成的练习不会保存为成绩。")) return;
              setStage("library");
              setAttempts([]);
              setResult(null);
              setAnswer("");
              setFeedback(null);
              setError("");
              setNotice("已结束本轮练习，已有成绩保留。");
            }}
          >
            结束本轮练习
          </Button>
        </div>
      )}
      {stage === "results" && result && (
        <div className="language-panel">
          <h2>本轮结果</h2>
          <p>
            答对 {attempts.filter((entry) => entry.correct).length} / {attempts.length} 题
          </p>
          <ul>
            {attempts.map((entry) => (
              <li key={entry.itemIndex}>
                {lesson.items[entry.itemIndex]?.expression}：{entry.correct ? "正确" : "待巩固"}
              </li>
            ))}
          </ul>
          <div className="inline-actions">
            <Button disabled={saved} onClick={save}>
              {saved ? "已保存" : "保存学习记录 / 重试"}
            </Button>
            <Button disabled={!saved} onClick={() => setStage("library")}>
              返回课程
            </Button>
            {wrong.length > 0 && (
              <Button disabled={!saved} onClick={() => start(wrong)}>
                只练错题
              </Button>
            )}
          </div>
          <p role="status">{saved ? "学习记录已保存" : "请保存本轮结果后再开始下一轮。"}</p>
          <details>
            <summary>复制本轮结果备份</summary>
            <textarea aria-label="本轮结果 JSON" readOnly value={JSON.stringify(result, null, 2)} />
          </details>
        </div>
      )}
      {stage === "library" && (
        <section className="language-panel">
          <h2>最近学习记录</h2>
          {history.length ? (
            <ul>
              {history
                .slice(-10)
                .reverse()
                .map((entry) => {
                  const targetIndex = allLessons.findIndex((l) => l.id === entry.lessonId);
                  const target = allLessons[targetIndex];
                  const missed = [
                    ...new Set(
                      entry.attempts
                        .filter((attempt) => !attempt.correct)
                        .map((attempt) => attempt.itemIndex),
                    ),
                  ];
                  const available =
                    !!target && missed.every((index) => index < target.items.length);
                  return (
                    <li key={entry.id}>
                      {entry.lessonTitle ??
                        allLessons.find((l) => l.id === entry.lessonId)?.title ??
                        "已保存课程"}{" "}
                      · {entry.attempts.filter((a) => a.correct).length}/{entry.attempts.length} 题
                      · {new Date(entry.completedAt).toLocaleString()}
                      {missed.length > 0 && (
                        <div>
                          <Button
                            variant="secondary"
                            disabled={!ready || !available}
                            onClick={() => start(missed, targetIndex)}
                          >
                            复习这次错题（{missed.length}）
                          </Button>
                          {!available && <p>原课程已删除或内容不匹配，历史成绩仍保留。</p>}
                        </div>
                      )}
                    </li>
                  );
                })}
            </ul>
          ) : (
            <p>完成第一轮学习后，记录会显示在这里。</p>
          )}
        </section>
      )}
    </section>
  );
}
