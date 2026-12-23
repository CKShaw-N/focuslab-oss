// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { moduleBadge, moduleIcon } from "./child-module-card";

describe("moduleIcon", () => {
  it("uses a glyph included by the current icon font for number memory", () => {
    expect(moduleIcon("number-memory")).toBe("brain");
  });
});

describe("moduleBadge", () => {
  const model = (id: string, featured = false) =>
    ({
      featured,
      module: { id, category: "math" },
    }) as unknown as Parameters<typeof moduleBadge>[0];

  it("shows the training group, and keeps the recommendation", () => {
    expect(moduleBadge(model("arithmetic"))).toBe("左脑训练");
    expect(moduleBadge(model("schulte-grid", true))).toBe("推荐 · 右脑训练");
    expect(moduleBadge(model("ai-learning"))).toBe("开发中");
  });
});
