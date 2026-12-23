// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { HTMLAttributes } from "react";

import { classNames } from "@/lib/class-names";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  readonly tone?: "neutral" | "primary" | "success" | "warning" | "danger";
}

export function Badge({ className, tone = "neutral", ...props }: BadgeProps) {
  return <span {...props} className={classNames("badge", `badge--${tone}`, className)} />;
}
