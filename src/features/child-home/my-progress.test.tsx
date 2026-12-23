// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { MyProgress } from "./my-progress";

describe("MyProgress", () => {
  beforeEach(() => localStorage.clear());

  it("shows nothing before there are records", async () => {
    const { container } = render(<MyProgress />);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(container).toBeEmptyDOMElement();
  });

  it("leaves damaged records untouched", async () => {
    localStorage.setItem("focuslab.schulte-grid.v1", "{oops");
    render(<MyProgress />);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(screen.queryByText("我的进步")).not.toBeInTheDocument();
    expect(localStorage.getItem("focuslab.schulte-grid.v1")).toBe("{oops");
  });
});
