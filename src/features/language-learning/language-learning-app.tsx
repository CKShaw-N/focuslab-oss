// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useEffect, useRef, useState } from "react";
import { Button, Icon } from "@/components/ui";
import {
  FocusBar,
  SessionEnd,
  TrainingAbout,
  TrainingFold,
  TrainingPageHeader,
} from "@/components/training";
import { FocusSurface } from "@/features/training-focus/focus-surface";
import { PixelModuleArt } from "@/components/training/pixel-module-art";
import {
  answerMatches,
  lessons,
  loadLanguageHistory,
  saveLanguageRecord,
  shuffleRecallOrder,
  type LanguageRecord,
} from "@/modules/language-learning/learning";
import { useChildTrainingPermission } from "@/features/child-home/child-training-permission-context";
import { evaluateTrainingAccess } from "@/permissions";
import { loadCustomLessons, type CustomLesson } from "@/modules/language-learning/custom-lessons";
import {
  MOVIE_LESSON_ID,
  MOVIE_LESSON_TITLE,
  MOVIE_ROUND_SIZE,
  movieClips,
  pickRound,
} from "@/modules/language-learning/movie-clips";
import { SpeakButton } from "./speak-button";
import { reportTrainingEvent } from "@/features/training-coach";
import { MovieListening, type ListeningMode } from "./movie-listening";

export function LanguageLearningApp() {
  const policy = useChildTrainingPermission();
  const [lessonIndex, setLessonIndex] = useState(0);
  const [stage, setStage] = useState<"library" | "study" | "quiz" | "movie" | "results">("library");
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
  const [movieMode, setMovieMode] = useState<ListeningMode>("choose");
  // Set while a film-clip round (or its results) is on screen; null for word lessons.
  const [movieRound, setMovieRound] = useState<{ indexes: number[]; round: number } | null>(null);
  const allLessons = [...lessons, ...customLessons];
  const lesson = allLessons[lessonIndex] ?? lessons[0];
  const itemIndex = queue[position] ?? 0;
  const item = lesson.items[itemIndex] ?? lessons[0].items[0];
  const active = stage === "study" || stage === "quiz" || stage === "movie";
  const seconds = startedAt ? Math.max(0, Math.floor((tick - startedAt) / 1000)) : 0;
  const matchingLessons = allLessons
    .map((entry, index) => ({ entry, index }))
    .filter(({ entry }) =>
      `${entry.title}\n${entry.items.map((word) => `${word.expression} ${word.meaning}`).join("\n")}`
        .toLowerCase()
        .includes(search.trim().toLowerCase()),
    );
  const unsaved = active || (stage === "results" && !saved);
  const answerRef = useRef<HTMLInputElement>(null);
  const nextRef = useRef<HTMLButtonElement>(null);
  // Keep the keyboard flowing: type an answer, press Enter to check, Enter again for the next one.
  useEffect(() => {
    if (stage !== "quiz") return;
    if (feedback === null) answerRef.current?.focus();
    else nextRef.current?.focus();
  }, [stage, position, feedback]);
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
    setMovieRound(null);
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
    reportTrainingEvent({ moduleId: "language-learning", type: "round-start" });
  }
  function startMovie(indexes: number[] = pickRound()) {
    if (!accessAllowed(Date.now())) {
      setError("当前不在允许训练时间内，或今日时长已用完。");
      return;
    }
    setMovieRound({ indexes, round: Date.now() });
    setAttempts([]);
    setResult(null);
    setSaved(false);
    setStartedAt(Date.now());
    setTick(Date.now());
    setStage("movie");
    setError("");
    setNotice("");
  }
  // Called from the clip player's buttons; `tick` and `blocked` are at most a second old.
  function finishMovie(movieAttempts: LanguageRecord["attempts"]) {
    if (blocked || movieAttempts.length === 0) return;
    const finished: LanguageRecord = {
      id: crypto.randomUUID(),
      lessonId: MOVIE_LESSON_ID,
      lessonTitle: MOVIE_LESSON_TITLE,
      completedAt: new Date(Math.max(tick, startedAt)).toISOString(),
      seconds: Math.min(86400, seconds),
      attempts: movieAttempts,
    };
    setAttempts(movieAttempts);
    setResult(finished);
    setStage("results");
    save(finished);
  }
  function quitRound() {
    if (!window.confirm("结束本轮练习并返回课程？未完成的练习不会保存为成绩。")) return;
    setStage("library");
    setAttempts([]);
    setResult(null);
    setAnswer("");
    setFeedback(null);
    setError("");
    setNotice("已结束本轮练习，已有成绩保留。");
  }
  function submit() {
    if (feedback !== null || !answer.trim() || !accessAllowed(Date.now())) return;
    const correct = answerMatches(answer, item.answers);
    setAttempts([...attempts, { itemIndex, answer: answer.trim(), correct }]);
    setFeedback(correct);
    // Feedback stays until the child taps next, so a short card here interrupts nothing.
    // The last answer of a lesson is followed by its round end instead.
    reportTrainingEvent({
      moduleId: "language-learning",
      type: "answer",
      correct,
      waitsForChild: position + 1 < queue.length,
    });
  }
  function next() {
    if (feedback === null || !accessAllowed(Date.now())) return;
    if (position + 1 < queue.length) {
      setPosition(position + 1);
      setAnswer("");
      setFeedback(null);
    } else {
      const finished: LanguageRecord = {
        id: crypto.randomUUID(),
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        completedAt: new Date().toISOString(),
        seconds: Math.min(86400, Math.max(0, Math.floor((Date.now() - startedAt) / 1000))),
        attempts,
      };
      setResult(finished);
      setStage("results");
      reportTrainingEvent({ moduleId: "language-learning", type: "round-end" });
      // Save straight away so a child can never lose a finished round by forgetting a button.
      save(finished);
    }
  }
  function save(record: LanguageRecord | null = result) {
    if (!record) return;
    try {
      setHistory(saveLanguageRecord(localStorage, record).records);
      setSaved(true);
      setError("");
    } catch {
      setSaved(false);
      setError(
        "自动保存失败，本轮结果仍在页面中。请点“重试保存”，或复制下方结果备份；不要清除浏览器数据。",
      );
    }
  }
  const wrong = attempts.filter((entry) => !entry.correct).map((entry) => entry.itemIndex);
  const blockedAlert = blocked ? (
    <p className="language-focus__alert" role="alert">
      已达到训练时限或离开允许时段。请休息并返回学习首页；不会继续计分。
    </p>
  ) : null;

  return (
    <section className="language-app training-page" aria-labelledby="language-title">
      <TrainingPageHeader
        description="先学词句，再打乱顺序回忆作答。大小写和句末标点不影响评分。"
        eyebrow="英语入门"
        icon="book-open-text"
        meta={[
          { icon: "book-open-text", label: "10 组入门课程" },
          { icon: "play", label: "电影片段听力" },
          { icon: "hard-drives", label: "本地保存" },
        ]}
        onBack={(event) => {
          if (unsaved && !window.confirm("离开会丢失当前未保存的练习或结果。确认返回学习首页？"))
            event.preventDefault();
        }}
        title="语言学习"
        titleId="language-title"
      />
      {error && <p role="alert">{error}</p>}
      {blocked && !active && (
        <p role="alert">已达到训练时限或离开允许时段。请休息并返回学习首页；不会继续计分。</p>
      )}
      {stage === "library" && (
        <div className="language-home">
          <section
            className="training-launch language-launch"
            aria-labelledby="language-lesson-title"
          >
            <div className="language-launch__body">
              <p>今天这一课</p>
              <h2 id="language-lesson-title">{lesson.title}</h2>
              <ul className="training-launch__chips">
                <li>{lesson.items.length} 个词句</li>
                <li>学习 → 回忆 → 结果 → 错题重练</li>
              </ul>
            </div>
            <PixelModuleArt moduleId="language-learning" className="language-art" />
            <Button className="training-launch__start" disabled={!ready} onClick={() => start()}>
              <Icon name="play" weight="fill" />
              开始学习
            </Button>
            {notice && <p role="status">{notice}</p>}
          </section>
          <section
            className="training-card language-picker"
            aria-labelledby="language-picker-title"
          >
            <h2 id="language-picker-title">换一课</h2>
            <label className="training-field">
              <span>搜索课程或词句</span>
              <span className="training-search">
                <Icon name="magnifying-glass" />
                <input
                  className="input"
                  type="search"
                  maxLength={100}
                  placeholder="例如：颜色、apple"
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                />
              </span>
            </label>
            {search.trim() && (
              <p className="training-card__lead">
                找到 {matchingLessons.length} 个课程，选好后再开始。
              </p>
            )}
            <label className="training-field">
              <span>课程</span>
              <select
                className="input"
                value={lessonIndex}
                onChange={(e) => setLessonIndex(Number(e.target.value))}
              >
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
          </section>
          <section className="training-card language-movie" aria-labelledby="movie-listening-title">
            <div>
              <h2 id="movie-listening-title">电影片段听力</h2>
              <p className="training-card__lead">
                听电影里的一句英文台词，再选出或写出听到的话。每轮 {MOVIE_ROUND_SIZE}{" "}
                段，需要联网播放。
              </p>
            </div>
            <fieldset className="training-choice movie-mode">
              <legend>作答方式</legend>
              <label>
                <input
                  type="radio"
                  name="movie-mode"
                  checked={movieMode === "choose"}
                  onChange={() => setMovieMode("choose")}
                />
                选一选（三选一）
              </label>
              <label>
                <input
                  type="radio"
                  name="movie-mode"
                  checked={movieMode === "type"}
                  onChange={() => setMovieMode("type")}
                />
                写一写（自己输入）
              </label>
            </fieldset>
            <Button variant="secondary" disabled={!ready} onClick={() => startMovie()}>
              开始听力练习
            </Button>
          </section>
        </div>
      )}
      {stage === "movie" && movieRound && (
        <FocusSurface className="language-focus" label="电影片段听力">
          {blockedAlert}
          <MovieListening
            key={movieRound.round}
            indexes={movieRound.indexes}
            mode={movieMode}
            seconds={seconds}
            blocked={blocked}
            onFinish={finishMovie}
            onQuit={quitRound}
          />
        </FocusSurface>
      )}
      {(stage === "study" || stage === "quiz") && (
        <FocusSurface className="language-focus" label="语言学习专注练习">
          <FocusBar
            summary={
              <>
                <span>{lesson.title}</span>
                <span className="focus-bar__key">
                  <strong>
                    {position + 1}/{queue.length}
                  </strong>
                </span>
                <span>{stage === "study" ? "先学" : "回忆"}</span>
              </>
            }
            title="语言学习"
          >
            <Button variant="secondary" onClick={quitRound}>
              结束本轮练习
            </Button>
          </FocusBar>
          {blockedAlert}
          <div className="language-panel focus-surface__stage" data-stage={stage}>
            {stage === "study" ? (
              <>
                <h2 lang="en">{item.expression}</h2>
                <p>{item.meaning}</p>
                <p lang="en">{item.example}</p>
                <div className="inline-actions">
                  <SpeakButton text={item.expression} label="听发音" />
                  <SpeakButton text={item.example} label="听例句" rate={0.8} />
                </div>
                <Button
                  disabled={blocked}
                  onClick={() => {
                    if (!accessAllowed(Date.now())) return;
                    if (position + 1 < queue.length) setPosition(position + 1);
                    else {
                      setQueue(shuffleRecallOrder(queue));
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
                      ref={answerRef}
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
                    <SpeakButton text={item.expression} label="听正确读法" />
                    <p className="language-feedback__note">
                      按内置答案匹配，其他自然表达可能未被收录。
                    </p>
                    <Button ref={nextRef} disabled={blocked} onClick={next}>
                      {position + 1 < queue.length ? "下一题" : "查看结果"}
                    </Button>
                  </div>
                )}
              </>
            )}
          </div>
        </FocusSurface>
      )}
      {stage === "results" && result && (
        <SessionEnd
          againDisabled={!saved}
          details={
            <div className="language-result-details">
              <ul>
                {attempts.map((entry) => (
                  <li key={entry.itemIndex} lang={movieRound ? "en" : undefined}>
                    {movieRound
                      ? movieClips[entry.itemIndex]?.transcript
                      : lesson.items[entry.itemIndex]?.expression}
                    ：{entry.correct ? "正确" : "待巩固"}
                  </li>
                ))}
              </ul>
              <details>
                <summary>复制本轮结果备份</summary>
                <textarea
                  aria-label="本轮结果 JSON"
                  readOnly
                  value={JSON.stringify(result, null, 2)}
                />
              </details>
            </div>
          }
          extraAction={
            <>
              {wrong.length > 0 && (
                <Button
                  disabled={!saved}
                  size="sm"
                  variant="quiet"
                  onClick={() => (movieRound ? startMovie(wrong) : start(wrong))}
                >
                  只练错题
                </Button>
              )}
              <Button
                disabled={!saved}
                size="sm"
                variant="quiet"
                onClick={() => setStage("library")}
              >
                返回课程
              </Button>
            </>
          }
          highlight={
            <>
              <span>
                答对 {attempts.filter((entry) => entry.correct).length} / {attempts.length} 题
              </span>
              {wrong.length === 0 ? "，全部正确！" : "，错的再练一下就记住了。"}
            </>
          }
          onAgain={() => (movieRound ? startMovie() : start())}
          onRetrySave={() => save()}
          saveState={saved ? "saved" : "failed"}
          savedLabel="学习记录已自动保存"
          titleId="language-result-title"
        />
      )}
      {stage === "library" && (
        <TrainingFold
          className="language-history"
          hint={history.length ? `${history.length} 次` : "还没有"}
          icon="clock-counter-clockwise"
          title="最近学习记录"
        >
          {history.length ? (
            <ul>
              {history
                .slice(-10)
                .reverse()
                .map((entry) => {
                  const targetIndex = allLessons.findIndex((l) => l.id === entry.lessonId);
                  const target = allLessons[targetIndex];
                  const isMovie = entry.lessonId === MOVIE_LESSON_ID;
                  const missed = [
                    ...new Set(
                      entry.attempts
                        .filter((attempt) => !attempt.correct)
                        .map((attempt) => attempt.itemIndex),
                    ),
                  ];
                  const available = isMovie
                    ? missed.every((index) => index < movieClips.length)
                    : !!target && missed.every((index) => index < target.items.length);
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
                            onClick={() =>
                              isMovie ? startMovie(missed) : start(missed, targetIndex)
                            }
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
            <p className="training-card__lead">完成第一轮学习后，记录会显示在这里。</p>
          )}
        </TrainingFold>
      )}
      {stage === "library" && (
        <TrainingAbout>
          <p>记录只保存在这台设备的浏览器里，不会云同步。刷新页面会丢失还没做完的练习。</p>
          <p>
            “听发音”用的是设备自带的朗读功能，声音因设备而不同；暂时没有语音评分。家长用 AI
            创建的课程按参考答案判分，不是 AI 理解评分。
          </p>
          <p>
            电影片段共 {movieClips.length} 段，只取自允许商用和剪辑的开放版权电影，每段都标明出处。
          </p>
        </TrainingAbout>
      )}
    </section>
  );
}
