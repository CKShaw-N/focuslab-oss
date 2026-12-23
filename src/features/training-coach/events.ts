// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

/**
 * Training modules report a few moments to the coach. The coach only speaks at these moments,
 * so it never interrupts a question in progress.
 */
export const TRAINING_EVENT_NAME = "focuslab:training-event";

export type TrainingEvent =
  | { readonly moduleId: string; readonly type: "round-start" }
  | { readonly moduleId: string; readonly type: "round-end" }
  | {
      readonly moduleId: string;
      readonly type: "answer";
      readonly correct: boolean;
      /**
       * True when the module now waits for the child before showing the next question
       * (feedback with a "下一题" button), so a short card there interrupts nothing.
       * False when the next question appears straight away or a round timer is running.
       */
      readonly waitsForChild: boolean;
    };

export function reportTrainingEvent(event: TrainingEvent): void {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new CustomEvent<TrainingEvent>(TRAINING_EVENT_NAME, { detail: event }));
}

export function subscribeTrainingEvents(listener: (event: TrainingEvent) => void): () => void {
  const handler = (event: Event) => {
    if (event instanceof CustomEvent) listener(event.detail as TrainingEvent);
  };
  window.addEventListener(TRAINING_EVENT_NAME, handler);
  return () => window.removeEventListener(TRAINING_EVENT_NAME, handler);
}
