// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import ErrorPage from "./error";

describe("global error boundary", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("reports the error and lets a keyboard user retry", async () => {
    const user = userEvent.setup();
    const error = new Error("simulated render failure");
    const reset = vi.fn();
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    render(<ErrorPage error={error} reset={reset} />);

    expect(screen.getByRole("heading", { level: 1 })).toBeVisible();
    expect(consoleError).toHaveBeenCalledWith(error);

    const retry = screen.getByRole("button");
    retry.focus();
    await user.keyboard("{Enter}");
    expect(reset).toHaveBeenCalledOnce();
  });
});
