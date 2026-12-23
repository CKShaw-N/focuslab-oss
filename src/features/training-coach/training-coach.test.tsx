// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { recordModuleUsage } from "@/features/child-home/training-usage";

import { reportTrainingEvent } from "./events";
import { TRAINING_COACH_SETTINGS_KEY } from "./settings";
import { COACH_TOAST_MS, TrainingCoach } from "./training-coach";
import { TrainingRhythmSettings } from "./training-rhythm-settings";

const schulte = { id: "schulte-grid", name: "舒尔特方格", route: "/child/modules/schulte-grid" };

describe("TrainingCoach", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.useRealTimers());

  it("cheers at the start and hides the note again without taking focus", () => {
    vi.useFakeTimers();
    render(<TrainingCoach moduleId="arithmetic" otherGroupModules={[schulte]} />);
    act(() => reportTrainingEvent({ moduleId: "arithmetic", type: "round-start" }));
    expect(screen.getByRole("status")).toBeInTheDocument();
    act(() => vi.advanceTimersByTime(COACH_TOAST_MS));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("ignores events from other modules", () => {
    render(<TrainingCoach moduleId="arithmetic" />);
    act(() => reportTrainingEvent({ moduleId: "flashcards", type: "round-start" }));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("offers the other group with a one-tap link, and continuing keeps the child here", () => {
    localStorage.setItem(TRAINING_COACH_SETTINGS_KEY, JSON.stringify({ funFacts: false }));
    const now = Date.now();
    // 16 minutes of arithmetic in this sitting, counted the way the time guard counts it.
    for (let tick = 0; tick < 16 * 12; tick += 1) {
      recordModuleUsage(localStorage, "arithmetic", 5_000, now - (16 * 12 - tick) * 5_000);
    }
    render(<TrainingCoach moduleId="arithmetic" otherGroupModules={[schulte]} />);
    act(() => reportTrainingEvent({ moduleId: "arithmetic", type: "round-end" }));
    const card = screen.getByRole("region", { name: "训练小助手" });
    expect(card).toHaveTextContent("右脑训练");
    expect(screen.getByRole("link", { name: "去舒尔特方格" })).toHaveAttribute(
      "href",
      "/child/modules/schulte-grid",
    );
    fireEvent.click(screen.getByRole("button", { name: "继续现在的训练" }));
    expect(screen.queryByRole("region", { name: "训练小助手" })).not.toBeInTheDocument();
  });

  it("shows a fact at a round end and clears it when the next round starts", () => {
    render(<TrainingCoach moduleId="memory-palace" />);
    act(() => reportTrainingEvent({ moduleId: "memory-palace", type: "round-end" }));
    expect(screen.getByRole("region", { name: "训练小助手" })).toHaveTextContent("你知道吗");
    act(() => reportTrainingEvent({ moduleId: "memory-palace", type: "round-start" }));
    expect(screen.queryByRole("region", { name: "训练小助手" })).not.toBeInTheDocument();
  });
});

describe("TrainingCoach placement", () => {
  beforeEach(() => localStorage.clear());

  it("puts a round-end card under the result buttons instead of over them", async () => {
    const { container } = render(
      <>
        <div className="coach-slot" data-coach-slot="" />
        <TrainingCoach moduleId="memory-palace" />
      </>,
    );
    act(() => reportTrainingEvent({ moduleId: "memory-palace", type: "round-end" }));
    const slot = container.querySelector("[data-coach-slot]");
    await waitFor(() => expect(slot?.querySelector(".training-coach-card")).not.toBeNull());
    expect(document.querySelector(".training-coach .training-coach-card")).toBeNull();
  });
});

describe("TrainingRhythmSettings", () => {
  beforeEach(() => localStorage.clear());

  it("saves the parent's rhythm on this device", () => {
    render(<TrainingRhythmSettings />);
    fireEvent.change(screen.getByLabelText("同一组练多少分钟后建议换组"), {
      target: { value: "10" },
    });
    expect(JSON.parse(localStorage.getItem(TRAINING_COACH_SETTINGS_KEY) ?? "{}")).toMatchObject({
      rotationMinutes: 10,
    });
    fireEvent.click(screen.getByRole("switch", { name: /显示学习小知识/ }));
    expect(JSON.parse(localStorage.getItem(TRAINING_COACH_SETTINGS_KEY) ?? "{}")).toMatchObject({
      funFacts: false,
    });
    fireEvent.change(screen.getByLabelText("做多少道题后建议休息"), { target: { value: "-1" } });
    expect(screen.getByText("请填写 0 或正整数")).toBeInTheDocument();
  });
});
