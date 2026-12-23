// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { afterEach, expect, it, vi } from "vitest";
import { generationRequestSchema, MAX_GENERATED_BYTES, parseGeneratedContent } from "./contracts";
import { generateLearningDraft } from "./generate";
import { prepareFlashcardDrafts } from "./flashcard-preview";

const input = {
  kind: "flashcards" as const,
  material: "水在标准大气压下的沸点",
  language: "中文",
  level: "beginner" as const,
  count: 1,
  consentToSend: true as const,
};
const content = {
  kind: "flashcards",
  title: "科学",
  items: [{ frontText: "标准大气压下水的沸点？", backText: "100°C", mnemonicHint: "" }],
};
afterEach(() => vi.useRealTimers());
it("returns an unreviewed preview and makes one attempt", async () => {
  const generate = vi.fn().mockResolvedValue(JSON.stringify(content));
  expect(await generateLearningDraft(input, { generate })).toMatchObject({
    status: "unreviewed",
    content,
  });
  expect(generate).toHaveBeenCalledTimes(1);
});
it.each([
  { consentToSend: false },
  { material: " " },
  { count: 11 },
  { material: "a".repeat(6001) },
  { apiKey: "not-allowed" },
])("rejects invalid requests before calling a provider: %j", async (patch) => {
  const generate = vi.fn();
  await expect(generateLearningDraft({ ...input, ...patch }, { generate })).rejects.toMatchObject({
    code: "invalid-input",
  });
  expect(generate).not.toHaveBeenCalled();
});
it.each([
  "not json",
  "```json\n{}\n```",
  JSON.stringify({ ...content, secret: "extra" }),
  JSON.stringify({ ...content, items: [] }),
  "x".repeat(MAX_GENERATED_BYTES + 1),
])("rejects invalid output", async (raw) => {
  await expect(generateLearningDraft(input, { generate: async () => raw })).rejects.toMatchObject({
    code: "invalid-output",
  });
});
it("does not leak provider failures or retry", async () => {
  const generate = vi.fn().mockRejectedValue(new Error("secret-provider-key"));
  await expect(generateLearningDraft(input, { generate })).rejects.toThrow("AI 服务暂不可用");
  expect(generate).toHaveBeenCalledTimes(1);
});
it("times out and aborts the provider", async () => {
  vi.useFakeTimers();
  let signal: AbortSignal | undefined;
  const result = generateLearningDraft(input, {
    generate: async (_, received) => {
      signal = received;
      return new Promise<string>(() => {});
    },
  });
  const assertion = expect(result).rejects.toMatchObject({ code: "timeout" });
  await vi.advanceTimersByTimeAsync(30000);
  await assertion;
  expect(signal?.aborted).toBe(true);
  expect(vi.getTimerCount()).toBe(0);
});
it("validates mnemonic and language content and requested counts", () => {
  for (const value of [
    {
      kind: "mnemonic" as const,
      title: "记忆",
      items: [{ concept: "单词", explanation: "联想", recallQuestion: "想到了什么？" }],
    },
    {
      kind: "language" as const,
      title: "英语",
      items: [
        {
          expression: "hello",
          meaning: "你好",
          example: "Hello!",
          practiceQuestion: "如何问好？",
          answer: "Hello!",
        },
      ],
    },
  ]) {
    expect(parseGeneratedContent(JSON.stringify(value), { ...input, kind: value.kind })).toEqual(
      value,
    );
    expect(() => parseGeneratedContent(JSON.stringify(value), input)).toThrow();
  }
  expect(() => parseGeneratedContent(JSON.stringify(content), { ...input, count: 2 })).toThrow();
});
it("prepares existing card drafts without writing or carrying provider fields", () => {
  expect(prepareFlashcardDrafts(content, "deck-1")[0]).toMatchObject({
    deckId: "deck-1",
    frontText: content.items[0]?.frontText,
    imageUrl: null,
  });
  expect(generationRequestSchema.parse(input)).toEqual(input);
  expect(() => prepareFlashcardDrafts(content, "")).toThrow();
});
