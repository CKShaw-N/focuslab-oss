// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useId, useState, type ReactNode } from "react";

import { Icon } from "@/components/ui/icon";

export interface FocusBarProps {
  /** Small label for the running task; also names the focus dialog. */
  readonly title: string;
  readonly titleId?: string;
  /** One quiet line of live facts, such as the target and the time. */
  readonly summary?: ReactNode;
  /** Controls that stay tucked away until the handle is pressed. */
  readonly children?: ReactNode;
  /** Keeps the controls out, for example while the round is paused. */
  readonly forceOpen?: boolean;
}

/**
 * The only chrome left on a focus screen: a muted title, a line of live facts
 * and a small handle. Everything else (pause, reset, exit, notes) waits behind
 * the handle until the child asks for it.
 */
export function FocusBar({ children, forceOpen = false, summary, title, titleId }: FocusBarProps) {
  const [open, setOpen] = useState(false);
  const trayId = useId();
  const expanded = open || forceOpen;

  // When a pause ends, tuck the controls away again.
  const [wasForced, setWasForced] = useState(forceOpen);
  if (wasForced !== forceOpen) {
    setWasForced(forceOpen);
    if (!forceOpen) setOpen(false);
  }

  return (
    <div className="focus-bar" data-open={expanded ? "true" : "false"}>
      <div className="focus-bar__row">
        <h1 className="focus-bar__title" id={titleId}>
          {title}
        </h1>
        {summary ? <div className="focus-bar__summary">{summary}</div> : null}
        {children ? (
          <button
            aria-controls={trayId}
            aria-expanded={expanded}
            aria-label={expanded ? "收起控制按钮" : "显示控制按钮"}
            className="focus-bar__handle"
            disabled={forceOpen}
            type="button"
            onClick={() => setOpen((current) => !current)}
          >
            <Icon name={expanded ? "x" : "dots-three"} />
          </button>
        ) : null}
      </div>
      {children ? (
        <div className="focus-bar__tray" id={trayId}>
          {children}
        </div>
      ) : null}
    </div>
  );
}

export interface FocusDrawerProps {
  readonly label: string;
  readonly icon?: "note-pencil" | "info";
  /** Opens on first show, e.g. when restored notes already hold text. */
  readonly defaultOpen?: boolean;
  readonly children: ReactNode;
}

/** A side helper (notes, hints) that stays closed while the child works. */
export function FocusDrawer({
  children,
  defaultOpen = false,
  icon = "note-pencil",
  label,
}: FocusDrawerProps) {
  // Read once: afterwards the child opens and closes it.
  const [initiallyOpen] = useState(defaultOpen);
  return (
    <details className="focus-drawer" open={initiallyOpen}>
      <summary>
        <Icon name={icon} />
        {label}
      </summary>
      <div className="focus-drawer__body">{children}</div>
    </details>
  );
}
