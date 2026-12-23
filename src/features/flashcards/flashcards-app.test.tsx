// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { LocalStorageFlashcardRepository } from "@/services";

import { FlashcardsApp } from "./flashcards-app";

function createRepository(): LocalStorageFlashcardRepository {
  let id = 0;
  return new LocalStorageFlashcardRepository({
    storage: localStorage,
    createId: () => `test-${++id}`,
    now: () => new Date("2026-07-16T08:00:00.000Z"),
  });
}

async function seedCard(repository: LocalStorageFlashcardRepository) {
  await repository.createDeck({ title: "英语", description: "基础词汇" });
  await repository.createCard({
    deckId: "test-1",
    frontText: "apple",
    backText: "苹果",
    imageUrl: null,
    pronunciationText: "apple",
    exampleSentence: "I eat an apple.",
    mnemonicHint: "红苹果",
    tags: ["英语"],
  });
}

describe("FlashcardsApp", () => {
  beforeEach(() => localStorage.clear());

  it("creates a deck and card, reviews it, and records the result", async () => {
    const user = userEvent.setup();
    const repository = createRepository();
    render(
      <FlashcardsApp now={() => new Date("2026-07-16T08:00:00.000Z")} repository={repository} />,
    );

    await user.click(await screen.findByRole("tab", { name: "卡片管理" }));
    await user.type(screen.getByLabelText("卡片组名称"), "英语");
    await user.type(screen.getByLabelText("简短说明"), "基础词汇");
    await user.click(screen.getByRole("button", { name: "创建卡片组" }));
    await user.click(await screen.findByRole("button", { name: "新建卡片" }));
    await user.type(screen.getByLabelText("正面文字"), "apple");
    await user.type(screen.getByLabelText("背面文字"), "苹果");
    await user.type(screen.getByLabelText("发音文本"), "apple");
    await user.type(screen.getByLabelText("例句"), "I eat an apple.");
    await user.type(screen.getByLabelText("联想提示"), "红苹果");
    await user.type(screen.getByLabelText("标签"), "英语, 水果");
    await user.click(screen.getByRole("button", { name: "创建卡片" }));

    await user.click(await screen.findByRole("tab", { name: "今日复习" }));
    await user.click(screen.getByRole("button", { name: "开始或继续卡片复习" }));
    expect(await screen.findByRole("heading", { name: "apple" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "显示答案" }));
    expect(screen.getByText("苹果", { selector: "strong" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "暂停并返回" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "开始或继续卡片复习" }));
    expect(screen.getByText("苹果", { selector: "strong" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "掌握 · 3 天" }));

    expect(
      await screen.findByRole("heading", { name: "复习完啦！" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("tab", { name: "学习记录" }));
    expect(await screen.findByText(/掌握 · 3 天/)).toBeInTheDocument();
  });

  it("requires confirmation before soft-deleting a card", async () => {
    const user = userEvent.setup();
    const repository = createRepository();
    await seedCard(repository);
    render(<FlashcardsApp repository={repository} />);
    await user.click(await screen.findByRole("tab", { name: "卡片管理" }));

    await screen.findByRole("heading", { name: "apple" });
    const cardSection = document.querySelector<HTMLElement>('[data-card-id="test-2"]');
    expect(cardSection).not.toBeNull();
    if (!cardSection) throw new Error("Missing seeded card section");
    await user.click(within(cardSection).getByRole("button", { name: "删除" }));
    expect(screen.getByRole("dialog", { name: "删除卡片？" })).toBeInTheDocument();
    expect((await repository.load()).cards[0]?.deletedAt).toBeNull();

    await user.click(screen.getByRole("button", { name: "确认删除" }));
    expect(await screen.findByRole("heading", { name: "这个卡片组还是空的" })).toBeInTheDocument();
    expect((await repository.load()).cards[0]?.deletedAt).not.toBeNull();
  });
});
