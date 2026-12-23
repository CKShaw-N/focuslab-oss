// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useEffect, useState } from "react";

import { Icon } from "@/components/ui";
import {
  markTodayCelebrated,
  milestoneToday,
  peekTodayCelebration,
} from "@/features/child-home/practice-days";

/**
 * The first round that ends on a day that counts gets a cheer for the streak, once a day.
 * Practice is recorded while the round runs, so a short first round may not count yet;
 * the cheer then waits for a later round.
 */
export function StreakCheer() {
  // The end screen only appears in the browser after a round, so storage can be read here.
  const [streak] = useState(() =>
    typeof window === "undefined" ? null : peekTodayCelebration(window.localStorage, Date.now()),
  );
  useEffect(() => {
    if (streak) markTodayCelebrated(window.localStorage, Date.now());
  }, [streak]);
  if (!streak) return null;
  const badge = milestoneToday(streak);
  return (
    <p className="session-end__streak" role="status" data-badge={badge ? "true" : undefined}>
      <Icon name={badge ? "medal" : "fire"} weight="fill" />
      {badge
        ? `连续第 ${streak.days} 天！得到“${badge} 天徽章”`
        : streak.days === 1
          ? "今天打卡成功！"
          : `连续第 ${streak.days} 天！`}
    </p>
  );
}
