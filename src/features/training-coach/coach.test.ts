// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import {
  COACH_FACT_INTERVAL_MS,
  COACH_SITTING_BREAK_MS,
  TRAINING_COACH_PROGRESS_KEY,
  decideCoachResponse,
  freshCoachProgress,
  loadCoachProgress,
  saveCoachProgress,
  type CoachContext,
  type CoachProgress,
} from "./coach";
import type { TrainingEvent } from "./events";
import { DEFAULT_TRAINING_COACH_SETTINGS, type TrainingCoachSettings } from "./settings";

const start = new Date(2026, 11, 21, 9, 0, 0).getTime();
const schulte = { id: "schulte-grid", name: "舒尔特方格", route: "/child/modules/schulte-grid" };

function context(overrides: Partial<CoachContext> = {}): CoachContext {
  return {
    nowMs: start,
    settings: DEFAULT_TRAINING_COACH_SETTINGS,
    groupMinutes: { left: 0, right: 0 },
    moduleSessionMinutes: 0,
    sessionLimitMinutes: null,
    otherGroupModules: [schulte],
    ...overrides,
  };
}

function answer(waitsForChild: boolean, moduleId = "arithmetic"): TrainingEvent {
  return { moduleId, type: "answer", correct: true, waitsForChild };
}

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
}

function answerTimes(
  progress: CoachProgress,
  times: number,
  event: TrainingEvent,
  ctx: CoachContext = context(),
): CoachProgress {
  let current = progress;
  for (let index = 0; index < times; index += 1) {
    current = decideCoachResponse(current, event, ctx).progress;
  }
  return current;
}

describe("training coach", () => {
  const settings: TrainingCoachSettings = { ...DEFAULT_TRAINING_COACH_SETTINGS, funFacts: false };

  it("greets once per sitting at the first round start", () => {
    const first = decideCoachResponse(
      freshCoachProgress(start, settings),
      { moduleId: "arithmetic", type: "round-start" },
      context({ settings }),
    );
    expect(first.toast).toBeTruthy();
    const second = decideCoachResponse(
      first.progress,
      { moduleId: "arithmetic", type: "round-start" },
      context({ settings }),
    );
    expect(second.toast).toBeNull();
  });

  it("counts real answers and notes every tenth one", () => {
    const nine = answerTimes(
      freshCoachProgress(start, settings),
      9,
      answer(false),
      context({ settings }),
    );
    expect(nine.answered).toBe(9);
    const tenth = decideCoachResponse(nine, answer(false), context({ settings }));
    expect(tenth.toast).toBe("恭喜你，这次已经做了 10 道题！");
    expect(tenth.card).toBeNull();
  });

  it("asks for one more question, then offers the break while the module waits", () => {
    const ctx = context({ settings });
    const before = answerTimes(freshCoachProgress(start, settings), 29, answer(true), ctx);
    const announce = decideCoachResponse(before, answer(true), ctx);
    expect(announce.toast).toBe("恭喜你，这次已经做了 30 道题！再做一道，我们休息一下怎么样？");
    expect(announce.card).toBeNull();

    const offer = decideCoachResponse(announce.progress, answer(true), ctx);
    expect(offer.card?.kind).toBe("break");
    expect(offer.card && "body" in offer.card ? offer.card.body : "").toContain("31 道题");
    expect(offer.progress.nextBreakAtAnswered).toBe(61);
  });

  it("never interrupts a timed round: the break waits for the round to end", () => {
    const ctx = context({ settings });
    const before = answerTimes(freshCoachProgress(start, settings), 29, answer(false), ctx);
    const announce = decideCoachResponse(before, answer(false), ctx);
    expect(announce.toast).toContain("做完这一轮，我们休息一下怎么样？");
    const midRound = decideCoachResponse(announce.progress, answer(false), ctx);
    expect(midRound.card).toBeNull();
    const roundEnd = decideCoachResponse(
      midRound.progress,
      { moduleId: "arithmetic", type: "round-end" },
      ctx,
    );
    expect(roundEnd.card?.kind).toBe("break");
  });

  it("suggests a break after the set minutes even without questions", () => {
    const decision = decideCoachResponse(
      freshCoachProgress(start, settings),
      { moduleId: "schulte-grid", type: "round-end" },
      context({ settings, groupMinutes: { left: 0, right: 26 } }),
    );
    expect(decision.card?.kind).toBe("break");
  });

  it("warns before the parent's session limit closes the training", () => {
    const decision = decideCoachResponse(
      freshCoachProgress(start, settings),
      { moduleId: "arithmetic", type: "round-end" },
      context({ settings, moduleSessionMinutes: 18, sessionLimitMinutes: 20 }),
    );
    expect(decision.card?.kind).toBe("break");
    expect(decision.card && "body" in decision.card ? decision.card.body : "").toContain(
      "再过 2 分钟就到家长定的休息时间了",
    );
    expect(decision.progress.limitWarned).toBe(true);
  });

  it("suggests the other group once the current group has had its minutes", () => {
    const decision = decideCoachResponse(
      freshCoachProgress(start, settings),
      { moduleId: "arithmetic", type: "round-end" },
      context({ settings, groupMinutes: { left: 16, right: 0 } }),
    );
    expect(decision.card).toMatchObject({
      kind: "rotate",
      targetGroupLabel: "右脑训练",
      targets: [schulte],
    });
    expect(decision.progress.rotationPromptedAt.left).toBe(16);
    // Not again until another round of minutes has passed in that group.
    const soon = decideCoachResponse(
      decision.progress,
      { moduleId: "arithmetic", type: "round-end" },
      context({ settings, groupMinutes: { left: 20, right: 0 } }),
    );
    expect(soon.card).toBeNull();
  });

  it("doesn't suggest switching when no module of the other group can be opened", () => {
    const decision = decideCoachResponse(
      freshCoachProgress(start, settings),
      { moduleId: "arithmetic", type: "round-end" },
      context({ settings, groupMinutes: { left: 16, right: 0 }, otherGroupModules: [] }),
    );
    expect(decision.card).toBeNull();
    expect(decision.toast).toContain("这次已经完成 1 轮");
  });

  it("shows facts at round ends, spaced out and without repeats", () => {
    const ctx = context();
    const first = decideCoachResponse(
      freshCoachProgress(start, DEFAULT_TRAINING_COACH_SETTINGS),
      { moduleId: "arithmetic", type: "round-end" },
      ctx,
    );
    expect(first.card?.kind).toBe("fact");
    const soon = decideCoachResponse(
      first.progress,
      { moduleId: "arithmetic", type: "round-end" },
      context({ nowMs: start + 60_000 }),
    );
    expect(soon.card).toBeNull();
    const later = decideCoachResponse(
      soon.progress,
      { moduleId: "arithmetic", type: "round-end" },
      context({ nowMs: start + COACH_FACT_INTERVAL_MS + 60_000 }),
    );
    expect(later.card?.kind).toBe("fact");
    if (first.card?.kind === "fact" && later.card?.kind === "fact") {
      expect(later.card.fact.id).not.toBe(first.card.fact.id);
    }
  });

  it("doesn't show a fact right at the first question", () => {
    const decision = decideCoachResponse(
      freshCoachProgress(start, DEFAULT_TRAINING_COACH_SETTINGS),
      answer(true, "number-memory"),
      context(),
    );
    expect(decision.card).toBeNull();
  });

  it("starts a new sitting after a long break but keeps today's shown facts", () => {
    const storage = memoryStorage();
    const progress = {
      ...freshCoachProgress(start, settings),
      answered: 12,
      shownFactIds: ["sleep-and-memory"],
    };
    saveCoachProgress(storage, progress);
    expect(loadCoachProgress(storage, start + 60_000, settings).answered).toBe(12);
    const after = loadCoachProgress(storage, start + COACH_SITTING_BREAK_MS, settings);
    expect(after.answered).toBe(0);
    expect(after.shownFactIds).toEqual(["sleep-and-memory"]);
    storage.setItem(TRAINING_COACH_PROGRESS_KEY, "broken");
    expect(loadCoachProgress(storage, start, settings).answered).toBe(0);
  });
});
