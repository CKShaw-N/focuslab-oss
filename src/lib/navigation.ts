// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

export function isNavigationItemCurrent(pathname: string, href: string, exact = false): boolean {
  if (exact || href === "/") return pathname === href;

  return pathname === href || pathname.startsWith(`${href}/`);
}
