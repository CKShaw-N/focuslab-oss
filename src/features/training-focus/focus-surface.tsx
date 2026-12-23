// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useRef, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { classNames } from "@/lib/class-names";

import { useTrainingFocus } from "./use-training-focus";

export interface FocusSurfaceProps {
  readonly label: string;
  readonly className?: string;
  readonly children: ReactNode;
}

/**
 * A full-screen training screen laid over the page. Navigation, headers,
 * side panels and the Pomodoro button are out of reach until it closes.
 */
export function FocusSurface({ children, className, label }: FocusSurfaceProps) {
  const surface = useRef<HTMLElement>(null);
  useTrainingFocus(true, surface);
  return createPortal(
    <section
      ref={surface}
      aria-label={label}
      aria-modal="true"
      className={classNames("focus-surface", className)}
      data-focus-mode="true"
      role="dialog"
      tabIndex={-1}
    >
      {children}
    </section>,
    document.body,
  );
}
