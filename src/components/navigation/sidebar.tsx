// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { PortalNavigation } from "@/types/navigation";

import { NavigationLink } from "./navigation-link";

export interface SidebarProps {
  readonly navigation: PortalNavigation;
}

export function Sidebar({ navigation }: SidebarProps) {
  return (
    <aside className="sidebar">
      <p className="sidebar__eyebrow">{navigation.eyebrow}</p>
      <nav aria-label={navigation.ariaLabel}>
        <ul className="sidebar__list">
          {navigation.items.map((item) => (
            <li key={item.href}>
              <NavigationLink className="sidebar__link" item={item} />
            </li>
          ))}
        </ul>
      </nav>
    </aside>
  );
}
