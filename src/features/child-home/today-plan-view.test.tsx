// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import type { TodayPlanItem } from "./today-plan";
import { TodayPlan } from "./today-plan-view";

const item = (moduleId: string, done: boolean): TodayPlanItem => ({
  moduleId,
  title: moduleId,
  targetMinutes: 10,
  usedMinutes: done ? 10 : 0,
  done,
  fromParent: false,
});

describe("TodayPlan", () => {
  it("shows the practice streak", () => {
    render(
      <TodayPlan
        plan={[item("schulte-grid", true), item("arithmetic", false)]}
        streak={{ days: 4, practisedToday: true }}
      />,
    );
    expect(screen.getByText("已经连续练了 4 天")).toBeInTheDocument();
    expect(screen.getByText("完成 1 / 2")).toBeInTheDocument();
  });

  it("celebrates when everything is done", () => {
    const { container } = render(
      <TodayPlan plan={[item("schulte-grid", true)]} streak={{ days: 0, practisedToday: false }} />,
    );
    expect(screen.getByText("全部完成，真棒！")).toBeInTheDocument();
    expect(container.querySelector(".today-plan")).toHaveAttribute("data-all-done", "true");
    expect(screen.queryByText(/连续/)).not.toBeInTheDocument();
  });

  it("shows this week's dots and the rest card note", () => {
    render(
      <TodayPlan
        plan={[item("schulte-grid", false)]}
        restLine="用了一张休息卡，连续天数保住了。每周有一张。"
        streak={{ days: 3, practisedToday: false }}
        week={["done", "rest", "done", "today", "later", "later", "later"].map((state, index) => ({
          day: `2026-12-${14 + index}`,
          label: "一二三四五六日"[index]!,
          state: state as "done",
        }))}
      />,
    );
    expect(screen.getByRole("list", { name: "本周练习" })).toBeInTheDocument();
    expect(screen.getByLabelText("周二：用了休息卡")).toBeInTheDocument();
    expect(screen.getByText(/休息卡，连续天数保住了/)).toBeInTheDocument();
  });
});
