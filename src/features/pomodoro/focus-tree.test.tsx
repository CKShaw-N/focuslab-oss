// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FocusTree, ForestRow } from "./focus-tree";

describe("FocusTree", () => {
  it("names each stage for screen readers", () => {
    const { rerender } = render(<FocusTree stage={0} />);
    expect(screen.getByRole("img", { name: "一颗种子" })).toBeInTheDocument();
    rerender(<FocusTree stage={4} />);
    expect(screen.getByRole("img", { name: "长成大树" })).toBeInTheDocument();
    rerender(<FocusTree stage={2} wilted />);
    expect(screen.getByRole("img", { name: "小树蔫了" })).toBeInTheDocument();
  });

  it("shows at most ten trees and the counts", () => {
    const { container } = render(<ForestRow today={12} total={40} />);
    expect(container.querySelectorAll(".focus-forest__tree")).toHaveLength(10);
    expect(screen.getByText("+2")).toBeInTheDocument();
    expect(screen.getByText("我的小森林：今天 12 棵 · 一共 40 棵")).toBeInTheDocument();
  });
});
