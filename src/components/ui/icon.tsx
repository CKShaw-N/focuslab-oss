// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { classNames } from "@/lib/class-names";
import type { AppIconName } from "@/types/icon";

export interface IconProps {
  readonly className?: string;
  readonly name: AppIconName;
  readonly size?: "sm" | "md" | "lg" | "xl";
  readonly weight?: "regular" | "fill";
}

export function Icon({ className, name, size = "md", weight = "regular" }: IconProps) {
  return (
    <i
      aria-hidden="true"
      className={classNames(
        "app-icon",
        weight === "fill" ? "ph-fill" : "ph",
        `ph-${name}`,
        `app-icon--${size}`,
        className,
      )}
    />
  );
}
