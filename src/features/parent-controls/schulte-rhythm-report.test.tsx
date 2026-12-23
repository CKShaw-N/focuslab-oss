// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { SchulteRhythmReport } from "./schulte-rhythm-report";

describe("SchulteRhythmReport", () => {
  it("explains where the data will appear before any round is saved", async () => {
    localStorage.clear();
    render(<SchulteRhythmReport />);
    expect(
      await screen.findByText("孩子完成一轮舒尔特方格后，这里会出现详细数据。"),
    ).toBeInTheDocument();
    expect(screen.getByText(/不是医学或健康诊断/)).toBeInTheDocument();
  });
});
