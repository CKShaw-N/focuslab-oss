import type { ReactNode } from "react";

import { AppShell } from "@/components/layout/app-shell";
import { PortalAccessGate } from "@/components/layout/portal-access-gate";
import { guardianNavigation } from "@/config/navigation";

export default function ParentLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <AppShell navigation={guardianNavigation} variant="guardian">
      <PortalAccessGate requiredRole="parent">{children}</PortalAccessGate>
    </AppShell>
  );
}
