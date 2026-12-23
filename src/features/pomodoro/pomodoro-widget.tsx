// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import { useEffect, useRef, useState } from "react";
import { Button, Icon, IconButton } from "@/components/ui";
import { remainingTime, timerSettingsSchema, type Timer, type TimerAction } from "./timer";
import { updateTimer } from "./timer-store";
import { errorMessage } from "@/lib/error-message";

import { FocusPlanet, PlanetRow } from "./focus-planet";
import { FocusTree, ForestRow } from "./focus-tree";
import {
  FOCUS_THEMES,
  FOCUS_THEME_LABELS,
  collectionTotal,
  readFocusTheme,
  saveFocusTheme,
  syncForest,
  treeStage,
  treesToday,
  type FocusTheme,
  type Forest,
} from "./forest";

const labels = { focus: "专注", short: "短休息", long: "长休息" };

/** A short two-tone chime made in the browser, so no sound file is needed. */
function playChime() {
  try {
    const AudioContextClass =
      window.AudioContext ??
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioContextClass) return;
    const context = new AudioContextClass();
    [880, 660].forEach((frequency, index) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      const startAt = context.currentTime + index * 0.35;
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(0.2, startAt + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + 0.3);
      oscillator.connect(gain).connect(context.destination);
      oscillator.start(startAt);
      oscillator.stop(startAt + 0.32);
    });
    window.setTimeout(() => void context.close(), 1_000);
  } catch {
    // Sound is a nice-to-have; the on-screen notice still shows.
  }
}
export function PomodoroWidget() {
  const [timer, setTimer] = useState<Timer | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [view, setView] = useState<"timer" | "topic" | "durations">("timer");
  const [now, setNow] = useState(0);
  const [pollError, setPollError] = useState("");
  const [actionError, setActionError] = useState("");
  const error = actionError || pollError;
  const lastStatus = useRef<Timer["status"] | null>(null);
  const [busy, setBusy] = useState(false);
  const [settingsError, setSettingsError] = useState("");
  const lock = useRef(false);
  const [forest, setForest] = useState<Forest | null>(null);
  const [wilted, setWilted] = useState(false);
  const [theme, setTheme] = useState<FocusTheme>("tree");
  const themeRef = useRef<FocusTheme>("tree");
  useEffect(() => {
    let alive = true;
    let polling = false;
    const poll = async () => {
      if (polling || lock.current) return;
      polling = true;
      try {
        const next = await updateTimer("tick");
        if (alive) {
          // Chime once when a running round reaches its end while the page is open.
          if (lastStatus.current === "running" && next.status === "finished") playChime();
          lastStatus.current = next.status;
          setTimer(next);
          setNow(Date.now());
          setPollError("");
          try {
            themeRef.current = readFocusTheme(window.localStorage);
            setTheme(themeRef.current);
            setForest(
              syncForest(window.localStorage, next.completed, Date.now(), themeRef.current),
            );
          } catch {
            // The forest is a bonus; the timer keeps working without it.
          }
        }
      } catch (cause) {
        if (alive) setPollError(errorMessage(cause, "无法读取番茄钟"));
      } finally {
        polling = false;
      }
    };
    void poll();
    const interval = setInterval(() => {
      void poll();
    }, 1000);
    window.addEventListener("focus", poll);
    return () => {
      alive = false;
      clearInterval(interval);
      window.removeEventListener("focus", poll);
    };
  }, []);
  const act = async (action: TimerAction): Promise<boolean> => {
    if (lock.current) return false;
    lock.current = true;
    setBusy(true);
    try {
      const before = lastStatus.current;
      const next = await updateTimer(action);
      if (action === "reset" && next.phase === "focus" && before !== "idle") setWilted(true);
      if (action === "start" || action === "next") setWilted(false);
      lastStatus.current = next.status;
      setTimer(next);
      setNow(Date.now());
      setActionError("");
      return true;
    } catch (cause) {
      // Kept until the next action, so the 1-second poll doesn't wipe it before it can be read.
      setActionError(errorMessage(cause, "操作失败"));
      return false;
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const seconds = timer ? Math.ceil(remainingTime(timer, now) / 1000) : 0;
  const clock = `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
  const canEditTopic = timer !== null && timer.status === "idle" && timer.phase === "focus";
  const canEditDurations = timer !== null && timer.status === "idle";
  const collapse = () => {
    setExpanded(false);
    setView("timer");
    setSettingsError("");
  };
  const backToTimer = () => {
    setView("timer");
    setSettingsError("");
  };
  const panelTitle = view === "topic" ? "专注主题" : view === "durations" ? "时长设置" : "番茄钟";
  return (
    <aside className="pomodoro-widget" aria-label="番茄时钟">
      {!expanded ? (
        <Button
          className="pomodoro-launcher"
          data-idle={timer?.status === "running" || timer?.status === "finished" ? "false" : "true"}
          variant={timer?.status === "finished" ? "primary" : "secondary"}
          aria-expanded={false}
          onClick={() => setExpanded(true)}
        >
          <Icon name="timer" />
          <span className="pomodoro-launcher__label">
            番茄钟
            {timer?.status === "running" ? ` ${clock}` : ""}
            {timer?.status === "finished" ? ` · ${labels[timer.phase]}结束` : ""}
          </span>
        </Button>
      ) : (
        <section
          className="pomodoro-panel"
          aria-label="番茄钟面板"
          data-status={timer?.status ?? "loading"}
          data-view={view}
        >
          <header className="pomodoro-panel__header">
            <h2>
              <Icon name="timer" />
              {panelTitle}
            </h2>
            <IconButton aria-label="收起" icon="x" variant="quiet" onClick={collapse} />
          </header>
          {error ? (
            <p className="pomodoro-panel__error" role="alert">
              {error}
            </p>
          ) : null}
          {!timer ? (
            <p className="pomodoro-panel__hint">正在读取计时状态…</p>
          ) : view === "topic" ? (
            <form
              className="pomodoro-panel__form"
              key={JSON.stringify(timer.context)}
              onSubmit={(event) => {
                event.preventDefault();
                const topic = String(new FormData(event.currentTarget).get("topic") ?? "");
                void act({ type: "context", context: { topic, noteId: null } }).then((saved) => {
                  if (saved) backToTimer();
                });
              }}
            >
              <label className="pomodoro-panel__label" htmlFor="pomodoro-topic">
                专注主题
              </label>
              <input
                autoFocus
                id="pomodoro-topic"
                className="input"
                name="topic"
                maxLength={200}
                placeholder="这一轮想专注做什么？（可不填）"
                defaultValue={timer.context.topic}
                disabled={busy || !canEditTopic}
              />
              {timer.context.noteId ? (
                <p className="pomodoro-panel__hint">改成自己填写的主题后，就不再关联这条笔记。</p>
              ) : null}
              <div className="pomodoro-panel__form-actions">
                <Button type="submit" disabled={busy || !canEditTopic}>
                  保存主题
                </Button>
                <Button variant="ghost" onClick={backToTimer}>
                  返回计时
                </Button>
              </div>
            </form>
          ) : view === "durations" ? (
            <form
              className="pomodoro-panel__form"
              key={JSON.stringify(timer.settings)}
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                const parsed = timerSettingsSchema.safeParse({
                  focus: Number(form.get("focus")),
                  short: Number(form.get("short")),
                  long: Number(form.get("long")),
                });
                if (!parsed.success) {
                  setSettingsError("请输入允许范围内的整数分钟");
                  return;
                }
                setSettingsError("");
                void act({ type: "configure", settings: parsed.data }).then((saved) => {
                  if (saved) backToTimer();
                });
              }}
            >
              <fieldset className="pomodoro-panel__durations" disabled={busy || !canEditDurations}>
                <legend className="sr-only">番茄钟时长（分钟）</legend>
                {(
                  [
                    ["focus", "专注时长", 180],
                    ["short", "短休息时长", 60],
                    ["long", "长休息时长", 90],
                  ] as const
                ).map(([name, label, max]) => (
                  <label className="pomodoro-panel__duration" key={name}>
                    <span>{label}</span>
                    <input
                      aria-label={label}
                      className="input"
                      type="number"
                      inputMode="numeric"
                      name={name}
                      min={1}
                      max={max}
                      step={1}
                      required
                      defaultValue={timer.settings[name]}
                    />
                    <span className="pomodoro-panel__unit">分钟</span>
                  </label>
                ))}
              </fieldset>
              {settingsError ? (
                <p className="pomodoro-panel__error" role="alert">
                  {settingsError}
                </p>
              ) : null}
              {!canEditDurations ? (
                <p className="pomodoro-panel__hint">计时进行中不能修改，重置本轮后可以改。</p>
              ) : null}
              <div className="pomodoro-panel__form-actions">
                <Button
                  aria-label="保存番茄钟设置"
                  type="submit"
                  disabled={busy || !canEditDurations}
                >
                  保存设置
                </Button>
                <Button variant="ghost" onClick={backToTimer}>
                  返回计时
                </Button>
              </div>
              <p className="pomodoro-panel__footnote">
                每 4
                轮专注后长休息。收起面板不影响计时，训练独立计时。仅本浏览器保存，关闭浏览器期间不会响铃，重新打开时结算。
              </p>
            </form>
          ) : (
            <>
              <div className="pomodoro-panel__face">
                {timer.phase === "focus"
                  ? (() => {
                      const stage = treeStage(
                        timer.status === "finished"
                          ? 1
                          : 1 - remainingTime(timer, now) / (timer.settings.focus * 60_000),
                      );
                      const drooping = wilted && timer.status === "idle";
                      return theme === "planet" ? (
                        <FocusPlanet stage={stage} wilted={drooping} />
                      ) : (
                        <FocusTree stage={stage} wilted={drooping} />
                      );
                    })()
                  : null}
                <span className="pomodoro-panel__phase">{labels[timer.phase]}</span>
                <strong className="pomodoro-clock" aria-label="番茄钟剩余时间">
                  {clock}
                </strong>
                <span className="pomodoro-panel__count">已完成 {timer.completed} 轮专注</span>
              </div>
              {timer.status === "finished" ? (
                <p className="pomodoro-panel__notice" role="status">
                  这一轮{labels[timer.phase]}结束了
                  {timer.phase === "focus"
                    ? theme === "planet"
                      ? "，这颗星球加入了你的小星系"
                      : "，小树种进了你的小森林"
                    : ""}
                  ，准备好再进入下一阶段。
                </p>
              ) : wilted && timer.status === "idle" && timer.phase === "focus" ? (
                <p className="pomodoro-panel__notice" role="status">
                  {theme === "planet"
                    ? "这一轮没做完，星球暗下来了。没关系，下一轮再点亮一颗。"
                    : "这一轮没做完，小树蔫了。没关系，下一轮再种一棵。"}
                </p>
              ) : null}
              {timer.status === "idle" && timer.phase === "focus" ? (
                <div aria-label="专注时的样子" className="focus-theme-picker" role="group">
                  {FOCUS_THEMES.map((option) => (
                    <button
                      aria-pressed={theme === option}
                      key={option}
                      onClick={() => {
                        saveFocusTheme(window.localStorage, option);
                        themeRef.current = option;
                        setTheme(option);
                        setWilted(false);
                      }}
                      type="button"
                    >
                      {FOCUS_THEME_LABELS[option].name}
                    </button>
                  ))}
                </div>
              ) : null}
              {forest ? (
                theme === "planet" ? (
                  <PlanetRow
                    today={treesToday(forest, now, "planet")}
                    total={collectionTotal(forest, "planet")}
                  />
                ) : (
                  <ForestRow today={treesToday(forest, now)} total={collectionTotal(forest)} />
                )
              ) : null}
              <p className="pomodoro-panel__topic">
                <span>
                  专注主题：
                  {timer.context.topic ? (
                    <strong>{timer.context.topic}</strong>
                  ) : (
                    <span className="pomodoro-panel__muted">未设置</span>
                  )}
                </span>
                {timer.context.noteId ? (
                  <a href={`/child/notebook?note=${encodeURIComponent(timer.context.noteId)}`}>
                    {timer.status === "finished" && timer.phase === "focus"
                      ? "写本轮专注小结（可选）"
                      : "打开关联笔记"}
                  </a>
                ) : null}
              </p>
              {timer.status === "finished" ? (
                <Button
                  className="pomodoro-panel__primary"
                  disabled={busy || Boolean(error)}
                  onClick={() => void act("next")}
                >
                  准备下一阶段
                </Button>
              ) : (
                <Button
                  className="pomodoro-panel__primary"
                  disabled={busy || Boolean(error)}
                  onClick={() => void act(timer.status === "running" ? "pause" : "start")}
                >
                  {timer.status === "running"
                    ? "暂停番茄钟"
                    : timer.status === "paused"
                      ? "继续番茄钟"
                      : "开始番茄钟"}
                </Button>
              )}
              <div className="pomodoro-panel__links">
                {timer.status === "idle" ? (
                  <Button
                    variant="quiet"
                    size="sm"
                    disabled={busy || !canEditTopic}
                    onClick={() => setView("topic")}
                  >
                    <Icon name="target" />
                    修改主题
                  </Button>
                ) : (
                  <Button
                    variant="quiet"
                    size="sm"
                    disabled={busy || Boolean(error)}
                    onClick={() => {
                      if (window.confirm("重置本轮计时？已完成轮数不会清除。")) void act("reset");
                    }}
                  >
                    <Icon name="arrow-counter-clockwise" />
                    重置本轮
                  </Button>
                )}
                <Button
                  variant="quiet"
                  size="sm"
                  disabled={busy}
                  onClick={() => setView("durations")}
                >
                  <Icon name="sliders-horizontal" />
                  时长设置
                </Button>
              </div>
            </>
          )}
        </section>
      )}
    </aside>
  );
}
