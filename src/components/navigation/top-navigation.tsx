// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import Link from "next/link";

import { Icon } from "@/components/ui";
import { VisualThemeSwitcher } from "@/components/theme";
import { portalLinks } from "@/config/navigation";

import { NavigationLink } from "./navigation-link";
import { GuardianAccessButton } from "./guardian-access-button";
import { GuardianLogoutButton } from "./guardian-logout-button";

export interface TopNavigationProps {
  readonly variant: "child" | "guardian";
}

export function TopNavigation({ variant }: TopNavigationProps) {
  const visibleLinks = variant === "guardian" ? portalLinks : [];
  return (
    <header className="top-navigation">
      <div className="top-navigation__inner">
        <Link aria-label="专注成长儿童首页" className="brand" href="/child">
          <span aria-hidden="true" className="brand__mark">
            <Icon name="brain" size="lg" weight="fill" />
          </span>
          <span>专注成长</span>
        </Link>
        {visibleLinks.length > 0 ? (
          <nav aria-label="平台区域">
            <ul className="portal-links">
              {visibleLinks.map((item) => (
                <li key={item.href}>
                  <NavigationLink className="portal-link" item={item} />
                </li>
              ))}
            </ul>
          </nav>
        ) : (
          <span aria-hidden="true" />
        )}
        <div className="top-navigation__tools">
          <VisualThemeSwitcher />
          {variant === "child" ? <GuardianAccessButton /> : <GuardianLogoutButton />}
        </div>
      </div>
    </header>
  );
}
