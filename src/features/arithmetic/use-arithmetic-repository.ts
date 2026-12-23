// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { ArithmeticRepository, ArithmeticRepositorySnapshot } from "@/modules/arithmetic";
import { createBrowserArithmeticRepository } from "@/services";
import { errorMessage } from "@/lib/error-message";

export interface ArithmeticRepositoryActions {
  saveSettings(input: unknown): Promise<boolean>;
  saveRecord(input: unknown): Promise<boolean>;
}

export interface ArithmeticRepositoryState {
  readonly actions: ArithmeticRepositoryActions;
  readonly busy: boolean;
  readonly error: string | null;
  readonly snapshot: ArithmeticRepositorySnapshot | null;
}

export function useArithmeticRepository(
  repository?: ArithmeticRepository,
): ArithmeticRepositoryState {
  const repositoryRef = useRef<ArithmeticRepository | null>(null);
  const [snapshot, setSnapshot] = useState<ArithmeticRepositorySnapshot | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const activeRepository = repository ?? createBrowserArithmeticRepository();
    repositoryRef.current = activeRepository;
    void activeRepository
      .load()
      .then((next) => {
        if (!cancelled) {
          setSnapshot(next);
          setError(
            next.recoveredFromInvalidStorage
              ? "检测到损坏的心算数据，已恢复安全默认设置；原存储未被继续使用。"
              : null,
          );
        }
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(errorMessage(loadError, "无法加载心算训练数据"));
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
      operation: (activeRepository: ArithmeticRepository) => Promise<ArithmeticRepositorySnapshot>,
    ) => {
      const activeRepository = repositoryRef.current;
      if (!activeRepository) return false;
      setBusy(true);
      setError(null);
      try {
        setSnapshot(await operation(activeRepository));
        return true;
      } catch (operationError: unknown) {
        setError(errorMessage(operationError, "心算记录保存失败"));
        return false;
      } finally {
        setBusy(false);
      }
    },
    [],
  );

  return {
    actions: {
      saveSettings: (input) => mutate((active) => active.saveSettings(input)),
      saveRecord: (input) => mutate((active) => active.saveRecord(input)),
    },
    busy,
    error,
    snapshot,
  };
}
