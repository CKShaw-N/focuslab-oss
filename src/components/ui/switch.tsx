// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import type { ButtonHTMLAttributes } from "react";

import { classNames } from "@/lib/class-names";

export interface SwitchProps extends Omit<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "children" | "onChange" | "role"
> {
  readonly checked: boolean;
  readonly label: string;
  readonly description?: string;
  readonly onCheckedChange: (checked: boolean) => void;
}

export function Switch({
  checked,
  className,
  description,
  disabled = false,
  label,
  onCheckedChange,
  ...buttonProps
}: SwitchProps) {
  return (
    <button
      {...buttonProps}
      aria-checked={checked}
      className={classNames("switch", className)}
      disabled={disabled}
      role="switch"
      type="button"
      onClick={() => onCheckedChange(!checked)}
    >
      <span aria-hidden="true" className="switch__track">
        <span className="switch__thumb" />
      </span>
      <span className="switch__copy">
        <span className="switch__label">{label}</span>
        {description ? <span className="switch__description">{description}</span> : null}
      </span>
    </button>
  );
}
