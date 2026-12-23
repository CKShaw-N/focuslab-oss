// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { TrainingPageHeader } from "@/components/training";
import { LoadingState, Tabs } from "@/components/ui";
import type { FlashcardRepository } from "@/modules/flashcards";

import { FlashcardLibrary } from "./flashcard-library";
import { FlashcardRecords } from "./flashcard-records";
import { FlashcardReview } from "./flashcard-review";
import { FlashcardReviewStrategyPanel } from "./flashcard-review-strategy-panel";
import { useFlashcards } from "./use-flashcards";

export interface FlashcardsAppProps {
  readonly now?: () => Date;
  readonly repository?: FlashcardRepository;
}

export function FlashcardsApp({ now = () => new Date(), repository }: FlashcardsAppProps) {
  const { actions, busy, error, snapshot } = useFlashcards(repository);
  if (!snapshot) {
    return error ? (
      <p className="flashcard-message flashcard-message--error" role="alert">
        {error}
      </p>
    ) : (
      <LoadingState label="正在准备记忆卡片" />
    );
  }
  return (
    <section aria-labelledby="flashcards-title" className="flashcards-app training-page">
      <TrainingPageHeader
        description="做自己的正反面卡片，按间隔复习，一点点记牢。"
        eyebrow="间隔复习"
        icon="cards-three"
        title="记忆卡片"
        titleId="flashcards-title"
      />
      {error ? (
        <p className="flashcard-message flashcard-message--error" role="alert">
          {error}
        </p>
      ) : null}
      <Tabs
        ariaLabel="记忆卡片功能"
        items={[
          {
            value: "review",
            label: "今日复习",
            content: (
              <FlashcardReview
                actions={actions}
                busy={busy}
                now={now}
                snapshot={snapshot}
                error={error}
              />
            ),
          },
          {
            value: "library",
            label: "卡片管理",
            content: (
              <FlashcardLibrary actions={actions} busy={busy} error={error} snapshot={snapshot} />
            ),
          },
          {
            value: "strategy",
            label: "复习策略",
            content: (
              <FlashcardReviewStrategyPanel actions={actions} busy={busy} snapshot={snapshot} />
            ),
          },
          {
            value: "records",
            label: "学习记录",
            content: <FlashcardRecords snapshot={snapshot} />,
          },
        ]}
      />
    </section>
  );
}
