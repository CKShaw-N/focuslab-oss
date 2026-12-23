// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import { isNavigationItemCurrent } from "@/lib/navigation";
import type { NavigationItem } from "@/types/navigation";
import { Icon } from "@/components/ui";

export interface NavigationLinkProps {
  readonly item: NavigationItem;
  readonly className: string;
}

export function NavigationLink({ className, item }: NavigationLinkProps) {
  const pathname = usePathname();
  const isCurrent = isNavigationItemCurrent(pathname, item.href, item.exact);

  return (
    <Link
      aria-current={isCurrent ? "page" : undefined}
      aria-label={item.label}
      className={className}
      href={item.href}
    >
      <Icon name={item.icon} weight={isCurrent ? "fill" : "regular"} />
      <span>{item.label}</span>
    </Link>
  );
}
