// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { createPortal } from "react-dom";

import { FocusBar } from "@/components/training";
import { Button, Icon } from "@/components/ui";
import { useTrainingFocus } from "@/features/training-focus/use-training-focus";
import { reportTrainingEvent } from "@/features/training-coach";

export function NumberTrainingFocus({
  title,
  children,
}: {
  readonly title: string;
  readonly children: ReactNode;
}) {
  const [active, setActive] = useState(false);
  const [started, setStarted] = useState(false);
  const surface = useRef<HTMLElement>(null);
  const entry = useRef<HTMLButtonElement>(null);
  useTrainingFocus(active, surface);
  useEffect(() => {
    if (!active && started) entry.current?.focus({ preventScroll: true });
  }, [active, started]);

  if (!active)
    return (
      <div className="number-training-entry">
        <h2>{title}</h2>
        <p>
          {started
            ? "本页内的题目和输入已保留；离开页面或切换训练栏目不会保存本轮进度。"
            : "点击开始，进入独立专注界面。"}
        </p>
        <Button
          ref={entry}
          onClick={() => {
            setStarted(true);
            setActive(true);
            reportTrainingEvent({ moduleId: "number-memory", type: "round-start" });
          }}
        >
          {started ? `继续${title}` : `开始${title}`}
        </Button>
        <div className="coach-slot" data-coach-slot="" />
      </div>
    );

  return createPortal(
    <section
      ref={surface}
      role="dialog"
      aria-modal="true"
      aria-label={`${title}专注训练`}
      tabIndex={-1}
      className="number-training-focus focus-surface"
      data-focus-mode="true"
    >
      <FocusBar title={title}>
        <Button
          variant="secondary"
          onClick={() => {
            setActive(false);
            reportTrainingEvent({ moduleId: "number-memory", type: "round-end" });
          }}
        >
          <Icon name="pause" />
          暂停并返回
        </Button>
      </FocusBar>
      <div className="focus-surface__stage">{children}</div>
    </section>,
    document.body,
  );
}
