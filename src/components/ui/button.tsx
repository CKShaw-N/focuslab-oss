// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { forwardRef, type ButtonHTMLAttributes } from "react";

import { classNames } from "@/lib/class-names";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  readonly variant?: "primary" | "secondary" | "ghost" | "quiet" | "danger";
  readonly size?: "sm" | "md" | "lg";
  readonly isLoading?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    children,
    className,
    disabled = false,
    isLoading = false,
    size = "md",
    type = "button",
    variant = "primary",
    ...buttonProps
  },
  ref,
) {
  return (
    <button
      {...buttonProps}
      ref={ref}
      aria-busy={isLoading}
      className={classNames("button", `button--${variant}`, `button--${size}`, className)}
      disabled={disabled || isLoading}
      type={type}
    >
      {isLoading ? <span aria-hidden="true" className="button__spinner" /> : null}
      <span>{children}</span>
    </button>
  );
});
