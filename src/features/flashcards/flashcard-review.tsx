// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTrainingFocus } from "@/features/training-focus/use-training-focus";

import { FocusBar, SessionEnd } from "@/components/training";
import { Badge, Button, EmptyState, Icon } from "@/components/ui";
import {
  FLASHCARD_REVIEW_STRATEGY_LABELS,
  formatFlashcardInterval,
  getFlashcardReviewIntervalMinutes,
  selectDueFlashcards,
  type FlashcardRepositorySnapshot,
  type FlashcardReviewRating,
} from "@/modules/flashcards";

import { FlashcardImage } from "./flashcard-image";
import type { FlashcardActions } from "./use-flashcards";
import { reportTrainingEvent } from "@/features/training-coach";

const ratingOptions: readonly {
  readonly rating: FlashcardReviewRating;
  readonly label: string;
}[] = [
  { rating: "again", label: "再来一次" },
  { rating: "hard", label: "困难" },
  { rating: "good", label: "掌握" },
  { rating: "easy", label: "简单" },
];

export interface FlashcardReviewProps {
  readonly actions: FlashcardActions;
  readonly busy: boolean;
  readonly now: () => Date;
  readonly snapshot: FlashcardRepositorySnapshot;
  readonly error?: string | null;
}

export function FlashcardReview({ actions, busy, now, snapshot, error }: FlashcardReviewProps) {
  const [active, setActive] = useState(false);
  const [reviewed, setReviewed] = useState({ total: 0, remembered: 0 });
  const surface = useRef<HTMLElement>(null);
  const [revealedCardId, setRevealedCardId] = useState<string | null>(null);
  const [, setClockTick] = useState(0);
  // Re-check the queue every 30 seconds, so a card rated "再来一次" comes back once it is due.
  useEffect(() => {
    const timerId = window.setInterval(() => setClockTick((tick) => tick + 1), 30_000);
    return () => window.clearInterval(timerId);
  }, []);
  const nowDate = now();
  const queue = selectDueFlashcards(snapshot.cards, nowDate.toISOString());
  const card = queue[0];
  const deck = card
    ? snapshot.decks.find(
        (candidate) => candidate.id === card.deckId && candidate.deletedAt === null,
      )
    : null;

  useTrainingFocus(active && Boolean(card && deck), surface);
  if (!card || !deck) {
    const nextDueMs = snapshot.cards
      .filter((candidate) => candidate.deletedAt === null)
      .map((candidate) => Date.parse(candidate.nextReviewAt))
      .filter((dueMs) => dueMs > nowDate.getTime())
      .sort((left, right) => left - right)[0];
    const nextDueMinutes =
      nextDueMs === undefined
        ? null
        : Math.max(1, Math.ceil((nextDueMs - nowDate.getTime()) / 60_000));
    if (reviewed.total > 0) {
      return (
        <SessionEnd
          facts={[
            { label: "复习", value: `${reviewed.total} 张` },
            { label: "记住", value: `${reviewed.remembered} 张` },
          ]}
          highlight={
            nextDueMinutes === null
              ? "今天的卡片都复习完了，记住的会隔几天再出现。"
              : `今天的卡片都复习完了。下一张约 ${formatFlashcardInterval(nextDueMinutes)}后再来。`
          }
          title="复习完啦！"
          titleId="flashcard-session-end-title"
        />
      );
    }
    return (
      <EmptyState
        description={
          nextDueMinutes === null
            ? "新建卡片后会立即进入队列；完成评价后会按间隔安排下次复习。"
            : `下一张卡片约 ${formatFlashcardInterval(nextDueMinutes)}后到期，到时会自动出现在这里。`
        }
        title="今天暂时没有待复习卡片"
      />
    );
  }

  const revealed = revealedCardId === card.id;
  if (!active)
    return (
      <div>
        <p>待复习 {queue.length} 张。暂停会保留本页当前卡片；刷新或切换栏目不保留翻面状态。</p>
        <Button
          onClick={() => {
            setActive(true);
            reportTrainingEvent({ moduleId: "flashcards", type: "round-start" });
          }}
        >
          开始或继续卡片复习
        </Button>
        <div className="coach-slot" data-coach-slot="" />
      </div>
    );
  return createPortal(
    <section
      ref={surface}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="卡片专注复习"
      className="flashcard-review flashcard-review--focus focus-surface"
      data-focus-mode="true"
    >
      <FocusBar
        summary={
          <span className="focus-bar__key">
            还剩 <strong>{queue.length}</strong> 张
          </span>
        }
        title="卡片专注复习"
      >
        <Button
          variant="secondary"
          disabled={busy}
          onClick={() => {
            setActive(false);
            reportTrainingEvent({ moduleId: "flashcards", type: "round-end" });
          }}
        >
          <Icon name="pause" />
          暂停并返回
        </Button>
      </FocusBar>
      {error ? <p role="alert">{error}</p> : null}
      <div className="flashcard-review__meta">
        <Badge tone="primary">{deck.title}</Badge>
        <span>待复习 {queue.length} 张</span>
        <span>熟悉度 {card.familiarity}/5</span>
        <span>复习算法：{FLASHCARD_REVIEW_STRATEGY_LABELS[deck.reviewStrategy]}</span>
      </div>
      <div className="focus-surface__stage">
        <div className="flashcard-study-card">
          <p className="flashcard-study-card__side">正面</p>
          <h2 id="flashcard-review-title">{card.frontText}</h2>
          <FlashcardImage alt={`${card.frontText}的记忆图片`} imageUrl={card.imageUrl} />
          {card.pronunciationText ? <p>发音：{card.pronunciationText}</p> : null}
          {revealed ? (
            <div className="flashcard-study-card__answer">
              <p className="flashcard-study-card__side">背面</p>
              <strong>{card.backText}</strong>
              {card.exampleSentence ? <p>例句：{card.exampleSentence}</p> : null}
              {card.mnemonicHint ? <p>联想提示：{card.mnemonicHint}</p> : null}
              {card.tags.length > 0 ? <p>标签：{card.tags.join(" · ")}</p> : null}
            </div>
          ) : (
            <Button onClick={() => setRevealedCardId(card.id)}>显示答案</Button>
          )}
        </div>
        {revealed ? (
          <div aria-label="复习评价" className="flashcard-rating-grid">
            {ratingOptions.map((option) => (
              <Button
                disabled={busy}
                key={option.rating}
                variant={option.rating === "again" ? "secondary" : "primary"}
                onClick={() => {
                  void actions
                    .recordReview({ cardId: card.id, rating: option.rating })
                    .then((saved) => {
                      if (!saved) return;
                      setRevealedCardId(null);
                      setReviewed((count) => ({
                        total: count.total + 1,
                        remembered: count.remembered + (option.rating === "again" ? 0 : 1),
                      }));
                      reportTrainingEvent({
                        moduleId: "flashcards",
                        type: "answer",
                        correct: option.rating !== "again",
                        waitsForChild: false,
                      });
                      // Leave focus mode after the last due card instead of reopening it later by surprise.
                      if (queue.length <= 1 && option.rating !== "again") {
                        setActive(false);
                        reportTrainingEvent({ moduleId: "flashcards", type: "round-end" });
                      }
                    });
                }}
              >
                {option.label} ·{" "}
                {formatFlashcardInterval(
                  getFlashcardReviewIntervalMinutes(
                    deck.reviewStrategy,
                    option.rating,
                    card.familiarity,
                  ),
                )}
              </Button>
            ))}
          </div>
        ) : null}
      </div>
    </section>,
    document.body,
  );
}
