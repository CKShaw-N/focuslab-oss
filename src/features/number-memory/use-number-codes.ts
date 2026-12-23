// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { NumberCodeRepository, NumberCodeRepositorySnapshot } from "@/modules/number-memory";
import { createBrowserNumberCodeRepository } from "@/services";
import { errorMessage } from "@/lib/error-message";

export interface NumberCodeActions {
  saveOverride(input: unknown): Promise<boolean>;
  restoreDefault(input: unknown): Promise<boolean>;
  restoreAllDefaults(): Promise<boolean>;
  importJson(input: unknown): Promise<boolean>;
  exportJson(): Promise<string | null>;
}

export interface NumberCodeState {
  readonly actions: NumberCodeActions;
  readonly busy: boolean;
  readonly error: string | null;
  readonly snapshot: NumberCodeRepositorySnapshot | null;
}

export function useNumberCodes(repository?: NumberCodeRepository): NumberCodeState {
  const repositoryRef = useRef<NumberCodeRepository | null>(null);
  const [snapshot, setSnapshot] = useState<NumberCodeRepositorySnapshot | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const activeRepository = repository ?? createBrowserNumberCodeRepository();
    repositoryRef.current = activeRepository;
    void activeRepository
      .load()
      .then((next) => {
        if (!cancelled) {
          setSnapshot(next);
          setError(
            next.recoveredFromInvalidStorage
              ? "检测到损坏的数字编码数据，已恢复系统默认编码。"
              : null,
          );
        }
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(errorMessage(loadError, "无法加载数字编码"));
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
      operation: (activeRepository: NumberCodeRepository) => Promise<NumberCodeRepositorySnapshot>,
    ) => {
      const activeRepository = repositoryRef.current;
      if (!activeRepository) return false;
      setBusy(true);
      setError(null);
      try {
        setSnapshot(await operation(activeRepository));
        return true;
      } catch (operationError: unknown) {
        setError(errorMessage(operationError, "数字编码操作失败"));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  const actions: NumberCodeActions = {
    saveOverride: (input) => mutate((active) => active.saveOverride(input)),
    restoreDefault: (input) => mutate((active) => active.restoreDefault(input)),
    restoreAllDefaults: () => mutate((active) => active.restoreAllDefaults()),
    importJson: (input) => mutate((active) => active.importJson(input)),
    exportJson: async () => {
      const activeRepository = repositoryRef.current;
      if (!activeRepository) return null;
      setError(null);
      try {
        return await activeRepository.exportJson();
      } catch (exportError: unknown) {
        setError(errorMessage(exportError, "无法导出数字编码"));
        return null;
      }
    },
  };

  return { actions, busy, error, snapshot };
}
