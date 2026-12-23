// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { Badge, EmptyState } from "@/components/ui";
import {
  formatFlashcardInterval,
  type FlashcardRepositorySnapshot,
  type FlashcardReviewRating,
} from "@/modules/flashcards";

const ratingLabels: Readonly<Record<FlashcardReviewRating, string>> = {
  again: "再来一次",
  hard: "困难",
  good: "掌握",
  easy: "简单",
};

export interface FlashcardRecordsProps {
  readonly snapshot: FlashcardRepositorySnapshot;
}

export function FlashcardRecords({ snapshot }: FlashcardRecordsProps) {
  if (snapshot.reviewRecords.length === 0) {
    return (
      <EmptyState
        description="完成第一张卡片评价后，学习记录会显示在这里。"
        title="还没有学习记录"
      />
    );
  }
  return (
    <ol className="flashcard-record-list">
      {snapshot.reviewRecords.slice(0, 100).map((record) => {
        const card = snapshot.cards.find((candidate) => candidate.id === record.cardId);
        const deck = snapshot.decks.find((candidate) => candidate.id === record.deckId);
        return (
          <li key={record.id}>
            <div>
              <strong>{card?.frontText ?? "已删除卡片"}</strong>
              <p>
                {deck?.title ?? "已删除卡片组"} ·{" "}
                {new Date(record.reviewedAt).toLocaleString("zh-CN")}
              </p>
            </div>
            <Badge tone={record.rating === "again" ? "warning" : "success"}>
              {ratingLabels[record.rating]} · {formatFlashcardInterval(record.intervalMinutes)}
            </Badge>
          </li>
        );
      })}
    </ol>
  );
}
