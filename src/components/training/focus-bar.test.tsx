// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { FocusBar } from "./focus-bar";

describe("FocusBar", () => {
  it("keeps controls tucked away until the handle is pressed", async () => {
    const user = userEvent.setup();
    const { container } = render(
      <FocusBar summary={<span>第 1/10 题</span>} title="心算专注训练">
        <button type="button">暂停</button>
      </FocusBar>,
    );
    const bar = container.querySelector(".focus-bar");
    expect(screen.getByRole("heading", { name: "心算专注训练" })).toBeInTheDocument();
    expect(bar).toHaveAttribute("data-open", "false");

    const handle = screen.getByRole("button", { name: "显示控制按钮" });
    expect(handle).toHaveAttribute("aria-expanded", "false");
    await user.click(handle);
    expect(bar).toHaveAttribute("data-open", "true");
    expect(screen.getByRole("button", { name: "收起控制按钮" })).toHaveAttribute(
      "aria-expanded",
      "true",
    );
  });

  it("shows controls while paused and tucks them away when the pause ends", () => {
    const { container, rerender } = render(
      <FocusBar forceOpen title="舒尔特专注训练">
        <button type="button">继续</button>
      </FocusBar>,
    );
    expect(container.querySelector(".focus-bar")).toHaveAttribute("data-open", "true");
    rerender(
      <FocusBar title="舒尔特专注训练">
        <button type="button">暂停</button>
      </FocusBar>,
    );
    expect(container.querySelector(".focus-bar")).toHaveAttribute("data-open", "false");
  });
});
