// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { AppIconName } from "@/types/icon";

export interface NavigationItem {
  readonly href: string;
  readonly icon: AppIconName;
  readonly label: string;
  readonly exact?: boolean;
}

export interface PortalNavigation {
  readonly ariaLabel: string;
  readonly eyebrow: string;
  readonly items: readonly NavigationItem[];
}
