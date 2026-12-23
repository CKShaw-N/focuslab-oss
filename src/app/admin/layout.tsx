// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { ReactNode } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { PortalAccessGate } from "@/components/layout/portal-access-gate";
import { guardianNavigation } from "@/config/navigation";

export default function AdminLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <AppShell navigation={guardianNavigation} variant="guardian">
      <PortalAccessGate requiredRole="admin">{children}</PortalAccessGate>
    </AppShell>
  );
}
