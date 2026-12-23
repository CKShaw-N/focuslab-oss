// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { validateAiTestDatabaseUrl } from "./ai-test-target";
describe("AI database test target protection", () => {
  it("accepts only an explicit local test database", () => {
    expect(
      validateAiTestDatabaseUrl("postgresql://test:test@localhost:55432/focuslab_ai_test"),
    ).toContain("127.0.0.1:55432/focuslab_ai_test");
  });
  it.each([
    undefined,
    "postgresql://test:test@localhost:5432/focuslab",
    "postgresql://test:test@db.example.com/focuslab_ai_test",
    "postgresql://test:test@localhost/focuslab_ai_test?host=db.example.com",
    "https://localhost/focuslab_ai_test",
  ])("refuses unsafe target %s", (url) => {
    expect(() => validateAiTestDatabaseUrl(url)).toThrow();
  });
});
