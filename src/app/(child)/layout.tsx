// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { ReactNode } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { childNavigation } from "@/config/navigation";

export default function ChildLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <AppShell navigation={childNavigation}>{children}</AppShell>;
}
