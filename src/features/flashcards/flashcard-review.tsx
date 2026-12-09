"use client";

import { useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useTrainingFocus } from "@/features/training-focus/use-training-focus";

import { Badge, Button, EmptyState } from "@/components/ui";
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
  const surface = useRef<HTMLElement>(null);
  const [revealedCardId, setRevealedCardId] = useState<string | null>(null);
  const queue = useMemo(
    () => selectDueFlashcards(snapshot.cards, now().toISOString()),
    [now, snapshot.cards],
  );
  const card = queue[0];
  const deck = card
    ? snapshot.decks.find(
        (candidate) => candidate.id === card.deckId && candidate.deletedAt === null,
      )
    : null;

  useTrainingFocus(active && Boolean(card && deck), surface);
  if (!card || !deck) {
    return (
      <EmptyState
        description="新建卡片后会立即进入队列；完成评价后会按间隔安排下次复习。"
        title="今天暂时没有待复习卡片"
      />
    );
  }

  const revealed = revealedCardId === card.id;
  if (!active)
    return (
      <div>
        <p>待复习 {queue.length} 张。暂停会保留本页当前卡片；刷新或切换栏目不保留翻面状态。</p>
        <Button onClick={() => setActive(true)}>开始或继续卡片复习</Button>
      </div>
    );
  return createPortal(
    <section
      ref={surface}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label="卡片专注复习"
      className="flashcard-review flashcard-review--focus"
    >
      <header className="flashcard-focus-toolbar">
        <strong>卡片专注复习</strong>
        <Button variant="secondary" disabled={busy} onClick={() => setActive(false)}>
          暂停并返回
        </Button>
      </header>
      {error ? <p role="alert">{error}</p> : null}
      <div className="flashcard-review__meta">
        <Badge tone="primary">{deck.title}</Badge>
        <span>待复习 {queue.length} 张</span>
        <span>熟悉度 {card.familiarity}/5</span>
        <span>复习算法：{FLASHCARD_REVIEW_STRATEGY_LABELS[deck.reviewStrategy]}</span>
      </div>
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
                    if (saved) setRevealedCardId(null);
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
    </section>,
    document.body,
  );
}
