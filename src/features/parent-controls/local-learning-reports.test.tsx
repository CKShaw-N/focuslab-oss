// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";
import {
  LocalLearningReports,
  summarizeLearning,
  learningReportCsv,
} from "./local-learning-reports";
import { PALACE_KEY } from "@/modules/memory-palace/palace";
import { LANGUAGE_STORAGE_KEY } from "@/modules/language-learning/learning";

describe("local learning reports", () => {
  it("exports selected records with quoted fields and neutralized spreadsheet formulas", () => {
    const entry = {
      id: "one",
      title: '=SUM(1,2)\n"test"',
      completedAt: "2026-09-30T00:00:00Z",
      seconds: 30,
      correct: 1,
      total: 2,
    };
    const csv = learningReportCsv(
      [entry],
      [{ ...entry, title: "宫殿" }],
      7,
      Date.parse("2026-10-01T00:00:00Z"),
    );
    expect(csv.startsWith("\uFEFF")).toBe(true);
    expect(csv).toContain('"\'=SUM(1,2)\n""test"""');
    expect(csv).toContain("参考答案匹配");
    expect(csv).toContain("学习者自评");
    expect(learningReportCsv([entry], [], 7, Date.parse("2026-11-01T00:00:00Z"))).not.toContain(
      "SUM",
    );
  });
  beforeEach(() => localStorage.clear());
  it("uses weighted item totals, filters dates and excludes future records", () => {
    const now = Date.parse("2026-10-01T00:00:00Z");
    const entries = [
      {
        id: "one",
        title: "one",
        completedAt: "2026-09-30T00:00:00Z",
        seconds: 60,
        correct: 1,
        total: 1,
      },
      {
        id: "two",
        title: "two",
        completedAt: "2026-09-29T00:00:00Z",
        seconds: 30,
        correct: 0,
        total: 3,
      },
      {
        id: "old",
        title: "old",
        completedAt: "2026-08-01T00:00:00Z",
        seconds: 10,
        correct: 1,
        total: 1,
      },
      {
        id: "future",
        title: "future",
        completedAt: "2026-10-02T00:00:00Z",
        seconds: 999,
        correct: 1,
        total: 1,
      },
    ];
    expect(summarizeLearning(entries, 7, now)).toMatchObject({
      percent: 25,
      seconds: 90,
      total: 4,
    });
    expect(summarizeLearning(entries, 0, now).entries).toHaveLength(3);
    expect(summarizeLearning([], 7, now).percent).toBeNull();
  });
  it("shows history of deleted palaces and refreshes without writing", async () => {
    const raw = JSON.stringify({
      schemaVersion: 1,
      palaces: [],
      records: [
        {
          id: "ca16b36a-5320-443d-a0a0-c655020a5639",
          palaceId: "4f91a3bb-e4c4-44e9-8f96-88ca42b357de",
          title: "已删除的房间",
          completedAt: new Date().toISOString(),
          seconds: 90,
          recalled: [true, false],
        },
      ],
    });
    localStorage.setItem(PALACE_KEY, raw);
    render(<LocalLearningReports />);
    expect(await screen.findByText(/已删除的房间 · 自评记住 1\/2/)).toBeVisible();
    expect(screen.getByText("50%")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "刷新学习报告" }));
    expect(localStorage.getItem(PALACE_KEY)).toBe(raw);
  });
  it("keeps a damaged source distinct from a healthy empty source", async () => {
    localStorage.setItem(LANGUAGE_STORAGE_KEY, "broken");
    render(<LocalLearningReports />);
    expect(await screen.findByRole("alert")).toHaveTextContent("语言学习记录暂时无法读取");
    expect(screen.getByText("所选范围内暂无已保存的训练记录。")).toBeVisible();
    expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("broken");
    expect(screen.getByRole("button", { name: "导出学习报告" })).toBeDisabled();
  });
});
