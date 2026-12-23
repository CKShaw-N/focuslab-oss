// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

export const timerSettingsSchema = z
  .object({
    focus: z.number().int().min(1).max(180),
    short: z.number().int().min(1).max(60),
    long: z.number().int().min(1).max(90),
  })
  .strict();
export const defaultTimerSettings = { focus: 25, short: 5, long: 15 };
export const focusContextSchema = z
  .object({ topic: z.string().trim().max(200), noteId: z.string().uuid().nullable() })
  .strict();

export const timerSchema = z
  .object({
    version: z.literal(1),
    context: focusContextSchema.default({ topic: "", noteId: null }),
    settings: timerSettingsSchema.default(defaultTimerSettings),
    phase: z.enum(["focus", "short", "long"]),
    status: z.enum(["idle", "running", "paused", "finished"]),
    remaining: z
      .number()
      .int()
      .min(0)
      .max(180 * 60_000),
    deadline: z.number().finite().nonnegative().nullable(),
    completed: z.number().int().nonnegative().max(1_000_000),
  })
  .strict()
  .refine((value) => (value.status === "running") === (value.deadline !== null));
export type Timer = z.infer<typeof timerSchema>;
export type TimerAction =
  | "tick"
  | "start"
  | "pause"
  | "reset"
  | "next"
  | { type: "context"; context: z.infer<typeof focusContextSchema> }
  | { type: "configure"; settings: z.infer<typeof timerSettingsSchema> };
export const durations = { focus: 25 * 60_000, short: 5 * 60_000, long: 15 * 60_000 };
export const initialTimer: Timer = {
  version: 1,
  context: { topic: "", noteId: null },
  settings: defaultTimerSettings,
  phase: "focus",
  status: "idle",
  remaining: durations.focus,
  deadline: null,
  completed: 0,
};

export function advanceTimer(input: Timer, action: TimerAction, now: number): Timer {
  let state = timerSchema.parse(input);
  if (typeof action === "object") {
    if (action.type === "context") {
      if (state.status !== "idle" || state.phase !== "focus")
        throw new Error("请先回到未开始的专注阶段，再设置主题");
      return { ...state, context: focusContextSchema.parse(action.context) };
    }
    if (state.status !== "idle") throw new Error("请先重置本轮，再修改时长");
    const settings = timerSettingsSchema.parse(action.settings);
    return { ...state, settings, remaining: settings[state.phase] * 60_000 };
  }
  if (state.status === "running" && state.deadline !== null && state.deadline <= now) {
    state = {
      ...state,
      status: "finished",
      remaining: 0,
      deadline: null,
      completed: state.completed + (state.phase === "focus" ? 1 : 0),
    };
  }
  if (action === "pause" && state.status === "running") {
    return {
      ...state,
      remaining: Math.max(0, state.deadline! - now),
      deadline: null,
      status: "paused",
    };
  }
  if (action === "start" && (state.status === "idle" || state.status === "paused")) {
    return { ...state, status: "running", deadline: now + state.remaining };
  }
  if (action === "reset")
    return {
      ...state,
      status: "idle",
      remaining: state.settings[state.phase] * 60_000,
      deadline: null,
    };
  if (action === "next" && state.status === "finished") {
    const phase =
      state.phase === "focus" ? (state.completed % 4 === 0 ? "long" : "short") : "focus";
    return {
      ...state,
      phase,
      status: "idle",
      remaining: state.settings[phase] * 60_000,
      deadline: null,
    };
  }
  return state;
}

export function remainingTime(state: Timer, now: number) {
  return state.status === "running" ? Math.max(0, (state.deadline ?? now) - now) : state.remaining;
}
