// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { FocusPlanet, PlanetRow } from "./focus-planet";

describe("FocusPlanet", () => {
  it("fills up stage by stage and goes dark when given up", () => {
    const { container, rerender } = render(<FocusPlanet stage={0} />);
    expect(screen.getByRole("img", { name: "一颗安静的小星球" })).toBeInTheDocument();
    expect(container.querySelector(".focus-planet__house")).toBeNull();
    rerender(<FocusPlanet stage={3} />);
    expect(container.querySelector(".focus-planet__house")).not.toBeNull();
    rerender(<FocusPlanet stage={4} />);
    expect(screen.getByRole("img", { name: "小屋亮起了灯" })).toBeInTheDocument();
    expect(container.querySelectorAll(".focus-planet__twinkle")).toHaveLength(3);
    rerender(<FocusPlanet stage={4} wilted />);
    expect(screen.getByRole("img", { name: "星球暗下来了" })).toBeInTheDocument();
    expect(container.querySelectorAll(".focus-planet__twinkle")).toHaveLength(0);
  });

  it("lists today's planets in the small galaxy", () => {
    const { container } = render(<PlanetRow today={3} total={9} />);
    expect(container.querySelectorAll(".focus-forest__planet")).toHaveLength(3);
    expect(screen.getByText("我的小星系：今天 3 颗 · 一共 9 颗")).toBeInTheDocument();
  });
});
