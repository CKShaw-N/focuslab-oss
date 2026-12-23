// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { moduleTitle } from "./module-title";

describe("child module page title", () => {
  it("names the training", () => {
    expect(moduleTitle("schulte-grid")).toBe("舒尔特方格");
    expect(moduleTitle("arithmetic")).toBe("心算训练");
  });

  it("falls back for unknown modules", () => {
    expect(moduleTitle("nope")).toBe("训练模块");
  });
});
