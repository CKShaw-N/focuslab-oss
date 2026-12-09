"use client";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui";
import { remainingTime, timerSettingsSchema, type Timer, type TimerAction } from "./timer";
import { updateTimer } from "./timer-store";

const labels = { focus: "专注", short: "短休息", long: "长休息" };
export function PomodoroWidget() {
  const [timer, setTimer] = useState<Timer | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [now, setNow] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [settingsError, setSettingsError] = useState("");
  const lock = useRef(false);
  useEffect(() => {
    let alive = true;
    let polling = false;
    const poll = async () => {
      if (polling || lock.current) return;
      polling = true;
      try {
        const next = await updateTimer("tick");
        if (alive) {
          setTimer(next);
          setNow(Date.now());
          setError("");
        }
      } catch (cause) {
        if (alive) setError(cause instanceof Error ? cause.message : "无法读取番茄钟");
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
  const act = async (action: TimerAction) => {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    try {
      setTimer(await updateTimer(action));
      setNow(Date.now());
      setError("");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "操作失败");
    } finally {
      lock.current = false;
      setBusy(false);
    }
  };
  const seconds = timer ? Math.ceil(remainingTime(timer, now) / 1000) : 0;
  const clock = `${Math.floor(seconds / 60)
    .toString()
    .padStart(2, "0")}:${(seconds % 60).toString().padStart(2, "0")}`;
  return (
    <aside className="pomodoro-widget" aria-label="番茄时钟">
      {!expanded ? (
        <Button variant="secondary" aria-expanded={false} onClick={() => setExpanded(true)}>
          番茄钟{timer?.status === "running" ? ` ${clock}` : ""}
        </Button>
      ) : (
        <section className="pomodoro-panel">
          <header>
            <strong>番茄时钟</strong>
            <Button variant="ghost" onClick={() => setExpanded(false)}>
              隐藏浮窗
            </Button>
          </header>
          {error ? <p role="alert">{error}</p> : null}
          {timer ? (
            <>
              <p>
                {labels[timer.phase]} · 已完成 {timer.completed} 轮专注
              </p>
              <strong className="pomodoro-clock" aria-label="番茄钟剩余时间">
                {clock}
              </strong>
              <p>专注主题：{timer.context.topic || "未设置"}</p>
              {timer.context.noteId && (
                <a href={`/child/notebook?note=${encodeURIComponent(timer.context.noteId)}`}>
                  {timer.status === "finished" && timer.phase === "focus"
                    ? "写本轮专注小结（可选）"
                    : "打开关联笔记"}
                </a>
              )}
              <form
                key={JSON.stringify(timer.context)}
                onSubmit={(event) => {
                  event.preventDefault();
                  const topic = String(new FormData(event.currentTarget).get("topic") ?? "");
                  void act({ type: "context", context: { topic, noteId: null } });
                }}
              >
                <fieldset disabled={busy || timer.status !== "idle" || timer.phase !== "focus"}>
                  <legend>本轮主题（专注开始前设置）</legend>
                  <label htmlFor="pomodoro-topic">专注主题</label>
                  <input
                    id="pomodoro-topic"
                    className="input"
                    name="topic"
                    maxLength={200}
                    defaultValue={timer.context.topic}
                  />
                  <Button type="submit">保存主题并解除笔记关联</Button>
                </fieldset>
              </form>
              {timer.status === "finished" ? (
                <p role="status">本轮已完成。准备好后再进入下一阶段。</p>
              ) : null}
              <div className="inline-actions">
                {timer.status === "finished" ? (
                  <Button disabled={busy || Boolean(error)} onClick={() => void act("next")}>
                    准备下一阶段
                  </Button>
                ) : (
                  <Button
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
                <Button
                  variant="secondary"
                  disabled={busy || Boolean(error)}
                  onClick={() => {
                    if (window.confirm("重置本轮计时？已完成轮数不会清除。")) void act("reset");
                  }}
                >
                  重置本轮
                </Button>
              </div>
              <form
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
                  void act({ type: "configure", settings: parsed.data });
                }}
              >
                <fieldset disabled={busy || timer.status !== "idle"}>
                  <legend>自定义时长（分钟，重置后可修改）</legend>
                  <label>
                    专注时长
                    <input
                      className="input"
                      type="number"
                      name="focus"
                      min={1}
                      max={180}
                      step={1}
                      required
                      defaultValue={timer.settings.focus}
                    />
                  </label>
                  <label>
                    短休息时长
                    <input
                      className="input"
                      type="number"
                      name="short"
                      min={1}
                      max={60}
                      step={1}
                      required
                      defaultValue={timer.settings.short}
                    />
                  </label>
                  <label>
                    长休息时长
                    <input
                      className="input"
                      type="number"
                      name="long"
                      min={1}
                      max={90}
                      step={1}
                      required
                      defaultValue={timer.settings.long}
                    />
                  </label>
                  <Button type="submit">保存番茄钟设置</Button>
                </fieldset>
                {settingsError ? <p role="alert">{settingsError}</p> : null}
              </form>
              <p>每 4 轮专注后长休息。关闭浮窗不停止计时。</p>
              <p>仅本浏览器保存；关闭浏览器期间不会响铃，重新打开时结算。不影响训练自身计时。</p>
            </>
          ) : (
            <p>正在读取计时状态…</p>
          )}
        </section>
      )}
    </aside>
  );
}
