// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { ReactNode } from "react";

import type { PortalNavigation } from "@/types/navigation";

import { Sidebar } from "../navigation/sidebar";
import { TopNavigation } from "../navigation/top-navigation";
import { classNames } from "@/lib/class-names";

export interface AppShellProps {
  readonly children: ReactNode;
  readonly navigation: PortalNavigation;
  readonly variant?: "guardian" | "child";
}

export function AppShell({ children, navigation, variant = "guardian" }: AppShellProps) {
  return (
    <div className={classNames("app-shell", variant === "child" && "app-shell--child")}>
      <TopNavigation variant={variant} />
      <div className="app-shell__body">
        <Sidebar navigation={navigation} />
        <main className="main-content" id="main-content" tabIndex={-1}>
          {children}
        </main>
      </div>
    </div>
  );
}
