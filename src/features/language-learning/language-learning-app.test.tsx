// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { loadLanguageHistory } from "@/modules/language-learning/learning";
import { movieClips, pickRound } from "@/modules/language-learning/movie-clips";

import { LanguageLearningApp } from "./language-learning-app";

describe("LanguageLearningApp", () => {
  beforeEach(() => localStorage.clear());

  it("lets a child answer with the keyboard and saves the round automatically", async () => {
    const user = userEvent.setup();
    render(<LanguageLearningApp />);
    await user.click(await screen.findByRole("button", { name: "开始学习" }));
    for (let i = 0; i < 7; i++)
      await user.click(screen.getByRole("button", { name: "下一个词句" }));
    await user.click(screen.getByRole("button", { name: "开始回忆" }));

    // Recall comes in a shuffled order, so answer by the question on screen.
    const answers: Record<string, string> = {
      "用英语说：你好": "Hi,",
      "用英语说：谢谢你": "Thanks!",
      "用英语说：早上好": "good night",
      "用英语说：再见": "bye",
      "用英语说：晚安": "good night",
      "用英语说：你好吗？": "How are you",
      "用英语说：我很好。": "I’m fine.",
      "用英语说：对不起": "sorry",
    };
    const asked: string[] = [];
    for (let i = 0; i < 8; i++) {
      const prompt = screen.getByRole("heading", { level: 2 }).textContent!;
      asked.push(prompt);
      expect(screen.getByLabelText("你的答案")).toHaveFocus();
      await user.keyboard(`${answers[prompt]}{Enter}`);
      expect(screen.getByRole("button", { name: /下一题|查看结果/ })).toHaveFocus();
      await user.keyboard("{Enter}");
    }
    expect(new Set(asked).size).toBe(8);
    expect(asked).not.toEqual(Object.keys(answers));

    expect(screen.getByText("答对 7 / 8 题")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("学习记录已自动保存");
    expect(loadLanguageHistory(localStorage).records).toHaveLength(1);
    expect(screen.queryByRole("button", { name: "重试保存" })).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "只练错题" }));
    expect(screen.getByRole("heading", { name: "Good morning" })).toBeInTheDocument();
  });

  it("reads words aloud with the browser's own speech when the device supports it", async () => {
    const user = userEvent.setup();
    const speak = vi.fn();
    const cancel = vi.fn();
    class FakeUtterance {
      lang = "";
      rate = 1;
      voice: unknown = null;
      constructor(readonly text: string) {}
    }
    vi.stubGlobal("SpeechSynthesisUtterance", FakeUtterance);
    vi.stubGlobal("speechSynthesis", { speak, cancel, getVoices: () => [] });
    try {
      render(<LanguageLearningApp />);
      await user.click(await screen.findByRole("button", { name: "开始学习" }));
      await user.click(screen.getByRole("button", { name: "听发音" }));
      expect(speak).toHaveBeenLastCalledWith(
        expect.objectContaining({ text: "Hello", lang: "en-US", rate: 0.85 }),
      );
      await user.click(screen.getByRole("button", { name: "听例句" }));
      expect(speak).toHaveBeenLastCalledWith(expect.objectContaining({ text: "Hello, Anna!" }));
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("hides the pronunciation buttons where speech is not available", async () => {
    const user = userEvent.setup();
    render(<LanguageLearningApp />);
    await user.click(await screen.findByRole("button", { name: "开始学习" }));
    expect(screen.queryByRole("button", { name: "听发音" })).not.toBeInTheDocument();
  });

  describe("film clip listening", () => {
    const times = new WeakMap<HTMLMediaElement, number>();
    beforeEach(() => {
      vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue(undefined);
      vi.spyOn(HTMLMediaElement.prototype, "pause").mockReturnValue(undefined);
      // jsdom has no media engine: make seeking finish straight away.
      vi.spyOn(HTMLMediaElement.prototype, "currentTime", "get").mockImplementation(function (
        this: HTMLMediaElement,
      ) {
        return times.get(this) ?? 0;
      });
      vi.spyOn(HTMLMediaElement.prototype, "currentTime", "set").mockImplementation(function (
        this: HTMLMediaElement,
        value: number,
      ) {
        times.set(this, value);
        this.dispatchEvent(new Event("seeked"));
      });
    });
    afterEach(() => vi.restoreAllMocks());

    it("plays a line, takes typed answers, shows the credit and saves the round", async () => {
      vi.spyOn(Math, "random").mockReturnValue(0);
      const order = pickRound(8, () => 0);
      const user = userEvent.setup();
      render(<LanguageLearningApp />);
      await screen.findByRole("button", { name: "开始学习" });
      await user.click(screen.getByLabelText("写一写（自己输入）"));
      await user.click(screen.getByRole("button", { name: "开始听力练习" }));

      for (const [step, clipIndex] of order.entries()) {
        const clip = movieClips[clipIndex]!;
        expect(screen.getByText(/片段出自《/u)).toHaveTextContent("CC BY 3.0");
        await user.click(screen.getByRole("button", { name: /播放片段/u }));
        await waitFor(() => expect(HTMLMediaElement.prototype.play).toHaveBeenCalled());
        const typed = step === 0 ? "something else" : clip.transcript.toLowerCase();
        await user.type(screen.getByLabelText("你听到的话"), `${typed}{Enter}`);
        expect(screen.getByRole("status")).toHaveTextContent(clip.transcript);
        await user.keyboard("{Enter}");
      }

      expect(screen.getByText("答对 7 / 8 题")).toBeInTheDocument();
      const [saved] = loadLanguageHistory(localStorage).records;
      expect(saved).toMatchObject({ lessonId: "movie-listening", lessonTitle: "电影片段听力" });
      expect(saved?.attempts.map((attempt) => attempt.itemIndex)).toEqual(order);

      await user.click(screen.getByRole("button", { name: "只练错题" }));
      const focus = screen.getByRole("dialog", { name: "电影片段听力" });
      expect(within(focus).getByText("1/1")).toBeInTheDocument();
    });

    it("lets a child pick one of three lines", async () => {
      const user = userEvent.setup();
      render(<LanguageLearningApp />);
      await user.click(await screen.findByRole("button", { name: "开始听力练习" }));
      const choices = within(screen.getByRole("group", { name: "选出你听到的话" })).getAllByRole(
        "button",
      );
      expect(choices).toHaveLength(3);
      await user.click(choices[0]!);
      expect(screen.getByRole("status")).toHaveTextContent("原句");
      expect(screen.getByRole("button", { name: "下一段" })).toHaveFocus();
    });
  });
});
