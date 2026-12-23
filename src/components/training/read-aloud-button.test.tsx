// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ReadAloudButton } from "./read-aloud-button";

describe("ReadAloudButton", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    Reflect.deleteProperty(window, "speechSynthesis");
  });

  it("is hidden where the browser cannot speak", () => {
    render(<ReadAloudButton text="按顺序点数字" />);
    expect(screen.queryByRole("button", { name: /读给我听/ })).not.toBeInTheDocument();
  });

  it("reads the text in Chinese", async () => {
    const speak = vi.fn();
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: { speak, cancel: vi.fn(), getVoices: () => [] },
    });
    vi.stubGlobal(
      "SpeechSynthesisUtterance",
      class {
        lang = "";
        rate = 1;
        constructor(public text: string) {}
      },
    );
    render(<ReadAloudButton text="按顺序点数字" />);
    await userEvent.click(screen.getByRole("button", { name: /读给我听/ }));
    expect(speak).toHaveBeenCalledWith(
      expect.objectContaining({ text: "按顺序点数字", lang: "zh-CN" }),
    );
  });
});
