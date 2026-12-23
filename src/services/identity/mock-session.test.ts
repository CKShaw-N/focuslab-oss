// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { isMockIdentityEnabled } from "./mock-session";

describe("mock identity mode", () => {
  it("is available only in explicit development and test environments", () => {
    expect(isMockIdentityEnabled("production")).toBe(false);
    expect(isMockIdentityEnabled("development")).toBe(true);
    expect(isMockIdentityEnabled("test")).toBe(true);
    expect(isMockIdentityEnabled(undefined)).toBe(false);
    expect(isMockIdentityEnabled("prodution")).toBe(false);
  });
});
