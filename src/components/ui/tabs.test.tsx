// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { Tabs, type TabItem } from "./tabs";

const items: readonly TabItem[] = [
  { value: "overview", label: "概览", content: <p>概览内容</p> },
  { value: "disabled", label: "未开放", content: <p>不可见内容</p>, disabled: true },
  { value: "progress", label: "进度", content: <p>进度内容</p> },
];

describe("Tabs", () => {
  it("ignores a disabled default tab", () => {
    render(<Tabs ariaLabel="学习信息" defaultValue="disabled" items={items} />);

    expect(screen.getByRole("tab", { name: "概览" })).toHaveAttribute("aria-selected", "true");
    expect(screen.getByRole("tab", { name: "未开放" })).toHaveAttribute("aria-selected", "false");
    expect(screen.getByRole("tabpanel", { name: "概览" })).toHaveTextContent("概览内容");
  });

  it("supports arrow, Home, and End keyboard navigation while skipping disabled tabs", async () => {
    const user = userEvent.setup();
    render(<Tabs ariaLabel="学习信息" items={items} />);

    const overviewTab = screen.getByRole("tab", { name: "概览" });
    const progressTab = screen.getByRole("tab", { name: "进度" });
    overviewTab.focus();

    await user.keyboard("{ArrowRight}");
    expect(progressTab).toHaveFocus();
    expect(progressTab).toHaveAttribute("aria-selected", "true");

    await user.keyboard("{Home}");
    expect(overviewTab).toHaveFocus();

    await user.keyboard("{End}");
    expect(progressTab).toHaveFocus();
  });
});
