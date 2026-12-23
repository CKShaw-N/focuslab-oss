// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

import { Badge, Icon } from "@/components/ui";
import {
  evaluateTrainingAccess,
  permissionDenialLabels,
  type ModuleAccessPolicy,
} from "@/permissions";

import { TRAINING_SESSION_BREAK_MS, recordModuleUsage, type ModuleUsage } from "./training-usage";

const TICK_MS = 5_000;

export function trainingTimeBlock(
  policy: ModuleAccessPolicy,
  moduleId: string,
  usage: ModuleUsage,
  nowMs: number,
): string | null {
  if (usage.sessionMinutes >= policy.sessionMinutes) {
    return `已经连续练习 ${policy.sessionMinutes} 分钟了，先休息 ${TRAINING_SESSION_BREAK_MS / 60_000} 分钟再回来吧`;
  }
  const decision = evaluateTrainingAccess(policy, {
    moduleId,
    nowMs,
    usedTodayMinutes: Math.min(usage.usedTodayMinutes, 1_440),
  });
  return decision.allowed ? null : permissionDenialLabels[decision.reason];
}

export interface TrainingTimeGuardProps {
  readonly children: ReactNode;
  readonly initialBlock?: string | null;
  readonly moduleId: string;
  /** Null when no parent policy applies (local use): time is still counted, nothing is closed. */
  readonly policy: ModuleAccessPolicy | null;
}

/**
 * Counts time spent on a training page while it is visible and closes the training once the
 * parent's per-session limit, daily limit or allowed hours are reached. This applies to every
 * module the same way, including ones that don't check limits themselves. The time it counts
 * also lets the training coach suggest a break or the other training group.
 */
export function TrainingTimeGuard({
  children,
  initialBlock = null,
  moduleId,
  policy,
}: TrainingTimeGuardProps) {
  const [blockedReason, setBlockedReason] = useState<string | null>(initialBlock);

  useEffect(() => {
    if (blockedReason) return undefined;
    let lastTick = Date.now();
    const timerId = window.setInterval(() => {
      const nowMs = Date.now();
      const elapsedMs = nowMs - lastTick;
      lastTick = nowMs;
      if (document.visibilityState !== "visible") return;
      const usage = recordModuleUsage(window.localStorage, moduleId, elapsedMs, nowMs);
      const reason = policy ? trainingTimeBlock(policy, moduleId, usage, nowMs) : null;
      if (reason) setBlockedReason(reason);
    }, TICK_MS);
    return () => window.clearInterval(timerId);
  }, [blockedReason, moduleId, policy]);

  if (!blockedReason) return <>{children}</>;

  return (
    <section className="child-module-placeholder child-module-placeholder--restricted">
      <span className="child-module-placeholder__lock">
        <Icon name="warning-circle" size="xl" weight="fill" />
      </span>
      <Badge tone="warning">训练时间到了</Badge>
      <h1>{blockedReason}</h1>
      <p>这是家长设定的训练时间。已经保存的成绩都还在。</p>
      <Link className="child-module-placeholder__back" href="/child">
        返回学习首页
      </Link>
    </section>
  );
}
