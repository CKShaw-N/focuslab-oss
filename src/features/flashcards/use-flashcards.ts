// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { FlashcardRepository, FlashcardRepositorySnapshot } from "@/modules/flashcards";
import { createBrowserFlashcardRepository } from "@/services";
import { errorMessage } from "@/lib/error-message";

export interface FlashcardActions {
  createDeck(input: unknown): Promise<boolean>;
  updateDeck(input: unknown): Promise<boolean>;
  deleteDeck(input: unknown): Promise<boolean>;
  createCard(input: unknown): Promise<boolean>;
  updateCard(input: unknown): Promise<boolean>;
  deleteCard(input: unknown): Promise<boolean>;
  recordReview(input: unknown): Promise<boolean>;
  relearnCard(input: unknown): Promise<boolean>;
  importJson(input: unknown): Promise<boolean>;
  exportJson(): Promise<string | null>;
}

export interface FlashcardState {
  readonly actions: FlashcardActions;
  readonly busy: boolean;
  readonly error: string | null;
  readonly snapshot: FlashcardRepositorySnapshot | null;
}

export function useFlashcards(repository?: FlashcardRepository): FlashcardState {
  const repositoryRef = useRef<FlashcardRepository | null>(null);
  const [snapshot, setSnapshot] = useState<FlashcardRepositorySnapshot | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const activeRepository = repository ?? createBrowserFlashcardRepository();
    repositoryRef.current = activeRepository;
    void activeRepository
      .load()
      .then((next) => {
        if (!cancelled) {
          setSnapshot(next);
          setError(
            next.recoveredFromInvalidStorage
              ? "检测到损坏的记忆卡片数据，已恢复为空白安全状态。"
              : null,
          );
        }
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(errorMessage(loadError, "无法加载记忆卡片"));
        }
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });
    return () => {
      cancelled = true;
      if (repositoryRef.current === activeRepository) repositoryRef.current = null;
    };
  }, [repository]);

  const mutate = useCallback(
    async (
      operation: (activeRepository: FlashcardRepository) => Promise<FlashcardRepositorySnapshot>,
    ) => {
      const activeRepository = repositoryRef.current;
      if (!activeRepository) return false;
      setBusy(true);
      setError(null);
      try {
        setSnapshot(await operation(activeRepository));
        return true;
      } catch (operationError: unknown) {
        setError(errorMessage(operationError, "记忆卡片操作失败"));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const actions: FlashcardActions = {
    createDeck: (input) => mutate((active) => active.createDeck(input)),
    updateDeck: (input) => mutate((active) => active.updateDeck(input)),
    deleteDeck: (input) => mutate((active) => active.deleteDeck(input)),
    createCard: (input) => mutate((active) => active.createCard(input)),
    updateCard: (input) => mutate((active) => active.updateCard(input)),
    deleteCard: (input) => mutate((active) => active.deleteCard(input)),
    recordReview: (input) => mutate((active) => active.recordReview(input)),
    relearnCard: (input) => mutate((active) => active.relearnCard(input)),
    importJson: (input) => mutate((active) => active.importJson(input)),
    exportJson: async () => {
      const activeRepository = repositoryRef.current;
      if (!activeRepository) return null;
      setError(null);
      try {
        return await activeRepository.exportJson();
      } catch (exportError: unknown) {
        setError(errorMessage(exportError, "无法导出记忆卡片"));
        return null;
      }
    },
  };

  return { actions, busy, error, snapshot };
}
