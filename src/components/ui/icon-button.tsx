// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { ButtonHTMLAttributes } from "react";

import type { AppIconName } from "@/types/icon";

import { Button } from "./button";
import { Icon } from "./icon";

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  readonly "aria-label": string;
  readonly icon: AppIconName;
  readonly variant?: "primary" | "secondary" | "ghost" | "quiet" | "danger";
}

export function IconButton({ icon, variant = "ghost", ...buttonProps }: IconButtonProps) {
  return (
    <Button className="icon-button" size="sm" variant={variant} {...buttonProps}>
      <Icon name={icon} />
    </Button>
  );
}
