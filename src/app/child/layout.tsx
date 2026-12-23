// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { ReactNode } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { PortalAccessGate } from "@/components/layout/portal-access-gate";
import { childNavigation } from "@/config/navigation";

export default function ChildPortalLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <AppShell navigation={childNavigation} variant="child">
      <PortalAccessGate requiredRole="child">{children}</PortalAccessGate>
    </AppShell>
  );
}
