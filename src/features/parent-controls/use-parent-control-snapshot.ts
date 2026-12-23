// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import { createBrowserParentControlRepository, type ParentControlRepository } from "@/services";
import type { ParentControlSnapshot } from "@/permissions";
import { errorMessage } from "@/lib/error-message";

export interface ParentControlSnapshotState {
  readonly busy: boolean;
  readonly error: string | null;
  readonly snapshot: ParentControlSnapshot | null;
  save(next: unknown): Promise<ParentControlSnapshot | null>;
}

export function useParentControlSnapshot(
  repository?: ParentControlRepository,
): ParentControlSnapshotState {
  const repositoryRef = useRef<ParentControlRepository | null>(null);
  const [snapshot, setSnapshot] = useState<ParentControlSnapshot | null>(null);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const activeRepository = repository ?? createBrowserParentControlRepository();
    repositoryRef.current = activeRepository;
    void activeRepository
      .load()
      .then((next) => {
        if (!cancelled) {
          setSnapshot(next);
          setError(null);
        }
      })
      .catch((loadError: unknown) => {
        if (!cancelled) {
          setError(errorMessage(loadError, "无法加载家长控制设置"));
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

  const save = useCallback(async (next: unknown) => {
    const activeRepository = repositoryRef.current;
    if (!activeRepository) return null;
    setBusy(true);
    setError(null);
    try {
      const saved = await activeRepository.save(next);
      setSnapshot(saved);
      return saved;
    } catch (saveError: unknown) {
      setError(errorMessage(saveError, "无法保存家长控制设置"));
      return null;
    } finally {
      setBusy(false);
    }
  }, []);

  return { busy, error, save, snapshot };
}
