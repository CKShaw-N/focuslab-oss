// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { isLastInToday, nextInToday, todayHref } from "./today-sequence";

describe("today's list as a sequence", () => {
  const list = ["language-learning", "schulte-grid", "flashcards"];

  it("carries the list into the training link", () => {
    expect(todayHref("schulte-grid", list)).toBe(
      "/child/modules/schulte-grid?today=language-learning,schulte-grid,flashcards",
    );
    expect(todayHref("schulte-grid", ["schulte-grid"])).toBe("/child/modules/schulte-grid");
  });

  it("names the next training", () => {
    expect(nextInToday("/child/modules/language-learning", `?today=${list.join(",")}`)).toEqual({
      moduleId: "schulte-grid",
      name: "舒尔特方格",
      href: "/child/modules/schulte-grid?today=language-learning,schulte-grid,flashcards",
      position: 2,
      total: 3,
    });
  });

  it("stops at the end and outside the list", () => {
    const search = `?today=${list.join(",")}`;
    expect(nextInToday("/child/modules/flashcards", search)).toBeNull();
    expect(isLastInToday("/child/modules/flashcards", search)).toBe(true);
    expect(nextInToday("/child/modules/flashcards", "")).toBeNull();
    expect(nextInToday("/child/modules/arithmetic", search)).toBeNull();
  });

  it("ignores unknown modules in the address", () => {
    expect(nextInToday("/child/modules/schulte-grid", "?today=schulte-grid,evil")).toBeNull();
  });
});
