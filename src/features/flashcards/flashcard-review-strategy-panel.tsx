// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useMemo, useState } from "react";

import { Button, Select } from "@/components/ui";
import {
  FLASHCARD_REVIEW_STRATEGY_LABELS,
  flashcardReviewStrategySchema,
  type FlashcardRepositorySnapshot,
} from "@/modules/flashcards";

import type { FlashcardActions } from "./use-flashcards";

const reviewStrategyOptions = Object.entries(FLASHCARD_REVIEW_STRATEGY_LABELS).map(
  ([value, label]) => ({
    label,
    value: flashcardReviewStrategySchema.parse(value),
  }),
);

export interface FlashcardReviewStrategyPanelProps {
  readonly actions: Pick<FlashcardActions, "relearnCard" | "updateDeck">;
  readonly busy: boolean;
  readonly snapshot: FlashcardRepositorySnapshot;
}

export function FlashcardReviewStrategyPanel({
  actions,
  busy,
  snapshot,
}: FlashcardReviewStrategyPanelProps) {
  const [message, setMessage] = useState("");
  const activeDecks = useMemo(
    () => snapshot.decks.filter((deck) => deck.deletedAt === null),
    [snapshot.decks],
  );
  const deckTitles = useMemo(
    () => new Map(activeDecks.map((deck) => [deck.id, deck.title])),
    [activeDecks],
  );
  const reviewedCards = useMemo(() => {
    const reviewedCardIds = new Set(snapshot.reviewRecords.map((record) => record.cardId));

    return snapshot.cards.filter(
      (card) =>
        card.deletedAt === null && deckTitles.has(card.deckId) && reviewedCardIds.has(card.id),
    );
  }, [deckTitles, snapshot.cards, snapshot.reviewRecords]);

  const handleRelearn = async (cardId: string) => {
    setMessage("");
    if (await actions.relearnCard({ cardId })) setMessage("这张卡片已加入今日复习。");
  };

  return (
    <div className="flashcard-review-strategy-panel">
      <section className="flashcard-review-strategy-card" aria-labelledby="review-strategy-title">
        <div className="flashcard-review-strategy-heading">
          <span className="badge badge--success">复习算法</span>
          <h2 id="review-strategy-title">选择适合你的记忆节奏</h2>
          <p>
            每个卡组可以独立使用固定间隔、艾宾浩斯或莱特纳复习。修改只影响未来安排，不会删除既有记录。
          </p>
        </div>

        {activeDecks.length === 0 ? (
          <div className="flashcard-review-strategy-empty">
            <strong>还没有卡片组</strong>
            <p>创建卡组后即可选择复习算法。</p>
          </div>
        ) : (
          <div className="flashcard-review-strategy-list">
            {activeDecks.map((deck) => (
              <div className="flashcard-review-strategy-row" key={deck.id}>
                <div>
                  <strong>{deck.title}</strong>
                  <p>{FLASHCARD_REVIEW_STRATEGY_LABELS[deck.reviewStrategy]}</p>
                </div>
                <Select
                  disabled={busy}
                  label={`${deck.title}的复习算法`}
                  options={reviewStrategyOptions}
                  value={deck.reviewStrategy}
                  onChange={(event) => {
                    void actions.updateDeck({
                      id: deck.id,
                      title: deck.title,
                      description: deck.description,
                      reviewStrategy: flashcardReviewStrategySchema.parse(event.target.value),
                    });
                  }}
                />
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="flashcard-review-strategy-card" aria-labelledby="reviewed-cards-title">
        <div className="flashcard-review-strategy-heading">
          <span className="badge">再次学习</span>
          <h2 id="reviewed-cards-title">重新学习已完成的卡片</h2>
          <p>历史复习记录会保留，卡片会重新加入今日复习队列。</p>
        </div>

        {reviewedCards.length === 0 ? (
          <div className="flashcard-review-strategy-empty">
            <strong>还没有已学习卡片</strong>
            <p>完成一次卡片复习后，可以在这里再次学习。</p>
          </div>
        ) : (
          <ul className="flashcard-relearn-list" aria-label="已学习卡片">
            {reviewedCards.map((card) => (
              <li key={card.id}>
                <div>
                  <strong>{card.frontText}</strong>
                  <span>{deckTitles.get(card.deckId) ?? "未命名卡组"}</span>
                </div>
                <Button
                  disabled={busy}
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    void handleRelearn(card.id);
                  }}
                >
                  再次学习
                </Button>
              </li>
            ))}
          </ul>
        )}

        {message ? <p role="status">{message}</p> : null}
      </section>
    </div>
  );
}
