// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { advanceTimer, durations, initialTimer, remainingTime, timerSchema } from "./timer";

describe("pomodoro timer", () => {
  it("defaults old timers to no topic and preserves linked context across completion", () => {
    const { context: _context, ...legacy } = initialTimer;
    expect(timerSchema.parse(legacy).context).toEqual(_context);
    const context = { topic: "复习数字", noteId: "ab722742-5cef-42f0-a68b-6da56778dc10" };
    const linked = advanceTimer(initialTimer, { type: "context", context }, 0);
    const running = advanceTimer(linked, "start", 0);
    expect(advanceTimer(running, "tick", durations.focus).context).toEqual(context);
    expect(() => advanceTimer(running, { type: "context", context }, 1)).toThrow("请先");
    expect(() =>
      advanceTimer(
        initialTimer,
        { type: "context", context: { ...context, topic: "x".repeat(201) } },
        0,
      ),
    ).toThrow();
    expect(
      advanceTimer(linked, { type: "context", context: { topic: "独立主题", noteId: null } }, 0)
        .context.noteId,
    ).toBeNull();
  });
  it("migrates missing settings without changing an existing deadline", () => {
    const { settings: _settings, ...legacy } = advanceTimer(initialTimer, "start", 1000);
    expect(_settings.focus).toBe(25);
    const restored = timerSchema.parse(legacy);
    expect(restored.settings.focus).toBe(25);
    expect(restored.deadline).toBe(legacy.deadline);
  });
  it("validates custom durations and refuses changing an active round", () => {
    const action = { type: "configure" as const, settings: { focus: 10, short: 2, long: 8 } };
    const configured = advanceTimer(initialTimer, action, 0);
    expect(configured.remaining).toBe(600000);
    const started = advanceTimer(configured, "start", 0);
    expect(() => advanceTimer(started, action, 1)).toThrow("重置");
    expect(() =>
      advanceTimer(initialTimer, { ...action, settings: { ...action.settings, focus: 181 } }, 0),
    ).toThrow();
    const complete = advanceTimer(started, "tick", 600000);
    expect(advanceTimer(complete, "next", 600000).remaining).toBe(120000);
  });
  it("starts with an absolute deadline and pauses remaining time", () => {
    const started = advanceTimer(initialTimer, "start", 1000);
    expect(started.deadline).toBe(1000 + durations.focus);
    const paused = advanceTimer(started, "pause", 61000);
    expect(paused.remaining).toBe(durations.focus - 60000);
    expect(advanceTimer(paused, "start", 100000).deadline).toBe(100000 + paused.remaining);
  });
  it("settles a background completion only once", () => {
    const started = advanceTimer(initialTimer, "start", 0);
    const completed = advanceTimer(started, "tick", durations.focus + 90000);
    expect(completed.status).toBe("finished");
    expect(completed.completed).toBe(1);
    expect(advanceTimer(completed, "tick", durations.focus + 100000).completed).toBe(1);
    expect(remainingTime(started, durations.focus + 1)).toBe(0);
  });
  it("waits for confirmation and offers long break after four focus rounds", () => {
    let state = initialTimer;
    for (let round = 0; round < 4; round++) {
      state = advanceTimer(state, "start", 0);
      state = advanceTimer(state, "tick", durations.focus);
      state = advanceTimer(state, "next", durations.focus);
      expect(state.status).toBe("idle");
      expect(state.phase).toBe(round === 3 ? "long" : "short");
      if (round < 3) {
        state = advanceTimer(state, "start", 0);
        state = advanceTimer(state, "tick", durations.short);
        state = advanceTimer(state, "next", durations.short);
      }
    }
  });
  it("reset preserves completed rounds; corrupt running state is rejected", () => {
    expect(advanceTimer({ ...initialTimer, completed: 3 }, "reset", 0).completed).toBe(3);
    expect(timerSchema.safeParse({ ...initialTimer, status: "running" }).success).toBe(false);
  });
});
