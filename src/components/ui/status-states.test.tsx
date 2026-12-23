// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { EmptyState } from "./empty-state";
import { LoadingState } from "./loading-state";

describe("status states", () => {
  it("announces loading without exposing the decorative spinner", () => {
    const { container } = render(<LoadingState label="正在读取训练记录" />);

    expect(screen.getByRole("status")).toHaveTextContent("正在读取训练记录");
    expect(container.querySelector("[aria-hidden='true']")).toBeInTheDocument();
  });

  it("renders user-provided copy as text instead of executable markup", () => {
    const unsafeCopy = '<img src=x onerror="window.__xss=true">';

    const { container } = render(<EmptyState description={unsafeCopy} title="暂无训练记录" />);

    expect(screen.getByText(unsafeCopy)).toBeVisible();
    expect(container.querySelector("img")).toBeNull();
  });
});
