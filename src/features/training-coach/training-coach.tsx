// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { Button } from "@/components/ui";
import { readAllModuleUsage } from "@/features/child-home/training-usage";

import {
  decideCoachResponse,
  loadCoachProgress,
  saveCoachProgress,
  type CoachCard,
  type CoachModuleLink,
} from "./coach";
import { subscribeTrainingEvents, type TrainingEvent } from "./events";
import { trainingGroupOf, type TrainingGroupId } from "./groups";
import { loadTrainingCoachSettings } from "./settings";

export const COACH_TOAST_MS = 6_000;

export interface TrainingCoachProps {
  readonly moduleId: string;
  /** The parent's per-session limit for this module, so the break nudge comes before it. */
  readonly sessionLimitMinutes?: number | null;
  /** Modules of the other group the child can open now. */
  readonly otherGroupModules?: readonly CoachModuleLink[];
}

function groupMinutes(nowMs: number): Record<TrainingGroupId, number> {
  const totals: Record<TrainingGroupId, number> = { left: 0, right: 0 };
  for (const [moduleId, usage] of Object.entries(readAllModuleUsage(window.localStorage, nowMs))) {
    const group = trainingGroupOf(moduleId);
    if (group) totals[group] += usage.sessionMinutes;
  }
  return totals;
}

/**
 * Cheers the child on and suggests a break or the other training group at natural breaks.
 * It listens for events the modules report and never takes focus or blocks the training.
 */
export function TrainingCoach({
  moduleId,
  sessionLimitMinutes = null,
  otherGroupModules = [],
}: TrainingCoachProps) {
  const [toast, setToast] = useState<string | null>(null);
  const [card, setCard] = useState<CoachCard | null>(null);
  const [slot, setSlot] = useState<HTMLElement | null>(null);
  const toastTimer = useRef<number | null>(null);

  // A card goes into the page's coach slot (under the result screen) when there is
  // one, so it never sits over a button the child wants to press.
  useEffect(() => {
    if (!card) return undefined;
    let frame = 0;
    let tries = 0;
    const find = () => {
      const slots = document.querySelectorAll<HTMLElement>("[data-coach-slot]");
      const found = slots.item(slots.length - 1) ?? null;
      if (found || tries >= 10) {
        setSlot(found);
        return;
      }
      tries += 1;
      frame = window.requestAnimationFrame(find);
    };
    frame = window.requestAnimationFrame(find);
    return () => window.cancelAnimationFrame(frame);
  }, [card]);

  const handle = useCallback(
    (event: TrainingEvent) => {
      if (event.moduleId !== moduleId) return;
      const nowMs = Date.now();
      const storage = window.localStorage;
      const settings = loadTrainingCoachSettings(storage);
      const groups = groupMinutes(nowMs);
      const usage = readAllModuleUsage(storage, nowMs)[moduleId];
      const decision = decideCoachResponse(loadCoachProgress(storage, nowMs, settings), event, {
        nowMs,
        settings,
        groupMinutes: groups,
        moduleSessionMinutes: usage?.sessionMinutes ?? 0,
        sessionLimitMinutes,
        otherGroupModules,
      });
      saveCoachProgress(storage, decision.progress);
      // A new round always starts clean; an old card never sits over the next question.
      if (event.type === "round-start") setCard(null);
      if (decision.card) setCard(decision.card);
      if (decision.toast) {
        setToast(decision.toast);
        if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
        toastTimer.current = window.setTimeout(() => setToast(null), COACH_TOAST_MS);
      }
    },
    [moduleId, otherGroupModules, sessionLimitMinutes],
  );

  useEffect(() => subscribeTrainingEvents(handle), [handle]);
  useEffect(
    () => () => {
      if (toastTimer.current !== null) window.clearTimeout(toastTimer.current);
    },
    [],
  );

  if (!toast && !card) return null;
  // In real fullscreen only the fullscreen element is visible, so show the coach inside it.
  const host = document.fullscreenElement ?? document.body;
  const inline = card !== null && slot !== null && slot.isConnected && !document.fullscreenElement;

  const cardView = card ? (
    <section
      aria-label="训练小助手"
      aria-live="polite"
      className="training-coach-card"
      data-kind={card.kind}
    >
      <strong className="training-coach-card__title">{card.title}</strong>
      {card.kind === "fact" ? <p>{card.fact.text}</p> : null}
      {card.kind === "break" ? (
        <>
          <p>{card.body}</p>
          {card.tip ? <p className="training-coach-card__tip">{card.tip}</p> : null}
        </>
      ) : null}
      {card.kind === "rotate" ? <p>{card.body}</p> : null}
      <div className="training-coach-card__actions">
        {card.kind === "break" ? (
          <>
            <Link className="button button--primary button--sm" href="/child">
              去休息一下
            </Link>
            <Button size="sm" variant="secondary" onClick={() => setCard(null)}>
              再练一会儿
            </Button>
          </>
        ) : null}
        {card.kind === "rotate" ? (
          <>
            {card.targets.map((target) => (
              <Link
                className="button button--primary button--sm"
                href={target.route}
                key={target.id}
              >
                去{target.name}
              </Link>
            ))}
            <Button size="sm" variant="secondary" onClick={() => setCard(null)}>
              继续现在的训练
            </Button>
          </>
        ) : null}
        {card.kind === "fact" ? (
          <Button size="sm" variant="secondary" onClick={() => setCard(null)}>
            知道啦
          </Button>
        ) : null}
      </div>
    </section>
  ) : null;

  return (
    <>
      {inline ? createPortal(cardView, slot) : null}
      {(toast && !card) || (card && !inline)
        ? createPortal(
            <div className="training-coach">
              {toast && !card ? (
                <p aria-live="polite" className="training-coach-toast" role="status">
                  {toast}
                </p>
              ) : null}
              {inline ? null : cardView}
            </div>,
            host,
          )
        : null}
    </>
  );
}
