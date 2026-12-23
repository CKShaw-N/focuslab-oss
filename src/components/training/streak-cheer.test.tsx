// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import {
  STREAK_CELEBRATED_KEY,
  localDay,
  markPracticeDay,
} from "@/features/child-home/practice-days";

import { StreakCheer } from "./streak-cheer";

describe("StreakCheer", () => {
  beforeEach(() => localStorage.clear());

  it("cheers once when today counts", () => {
    const now = Date.now();
    markPracticeDay(localStorage, now - 86_400_000);
    markPracticeDay(localStorage, now);
    const { unmount } = render(<StreakCheer />);
    expect(screen.getByRole("status")).toHaveTextContent("连续第 2 天！");
    expect(localStorage.getItem(STREAK_CELEBRATED_KEY)).toBe(localDay(now));
    unmount();
    render(<StreakCheer />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });

  it("stays quiet before today counts", () => {
    render(<StreakCheer />);
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
