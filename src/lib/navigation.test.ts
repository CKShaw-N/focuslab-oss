// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { isNavigationItemCurrent } from "./navigation";

describe("isNavigationItemCurrent", () => {
  it("matches the root route only exactly", () => {
    expect(isNavigationItemCurrent("/", "/")).toBe(true);
    expect(isNavigationItemCurrent("/parent", "/")).toBe(false);
  });

  it("matches a portal route and its descendants", () => {
    expect(isNavigationItemCurrent("/admin", "/admin")).toBe(true);
    expect(isNavigationItemCurrent("/admin/settings", "/admin")).toBe(true);
  });

  it("supports exact matching for a portal overview", () => {
    expect(isNavigationItemCurrent("/admin", "/admin", true)).toBe(true);
    expect(isNavigationItemCurrent("/admin/modules", "/admin", true)).toBe(false);
  });

  it("does not match a different route with the same prefix", () => {
    expect(isNavigationItemCurrent("/administrator", "/admin")).toBe(false);
    expect(isNavigationItemCurrent("/parenting", "/parent")).toBe(false);
  });
});
