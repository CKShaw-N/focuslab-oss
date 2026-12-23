// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { SegmentedControl } from "./segmented-control";

const options = [
  { label: "聚焦轨道", shortLabel: "轨道", value: "focus-rail" },
  { label: "性能矩阵", shortLabel: "矩阵", value: "performance-matrix" },
] as const;

function ControlledSegmentedControl() {
  const [value, setValue] = useState<(typeof options)[number]["value"]>("focus-rail");
  return (
    <SegmentedControl ariaLabel="视觉皮肤" onChange={setValue} options={options} value={value} />
  );
}

describe("SegmentedControl", () => {
  it("supports click and arrow-key selection", async () => {
    const user = userEvent.setup();
    render(<ControlledSegmentedControl />);

    const rail = screen.getByRole("radio", { name: "聚焦轨道" });
    const matrix = screen.getByRole("radio", { name: "性能矩阵" });
    expect(rail).toHaveAttribute("aria-checked", "true");

    await user.click(matrix);
    expect(matrix).toHaveAttribute("aria-checked", "true");

    await user.keyboard("{ArrowLeft}");
    expect(rail).toHaveAttribute("aria-checked", "true");
    expect(rail).toHaveFocus();
  });

  it("keeps complete accessible names when compact visual labels are present", () => {
    render(<ControlledSegmentedControl />);

    expect(screen.getByRole("radio", { name: "聚焦轨道" })).toHaveAccessibleName("聚焦轨道");
    expect(screen.getByRole("radio", { name: "性能矩阵" })).toHaveAccessibleName("性能矩阵");
  });
});
