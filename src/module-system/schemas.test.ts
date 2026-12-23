// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { schulteGridManifest } from "@/modules";

import { moduleManifestSchema, moduleQuerySchema } from "./schemas";

describe("moduleManifestSchema", () => {
  it("accepts a valid module manifest", () => {
    const result = moduleManifestSchema.parse(schulteGridManifest);

    expect(result.id).toBe("schulte-grid");
    expect(result.version).toBe("1.1.0");
  });

  it.each([
    ["uppercase ID", { id: "Schulte-Grid" }],
    ["unsafe route", { route: "https://example.com/module" }],
    ["unsafe settings route", { settingsRoute: "javascript:alert(1)" }],
    ["invalid version", { version: "version-one" }],
    ["reversed age range", { minAge: 12, maxAge: 8 }],
    ["active but disabled", { status: "installed-active", enabled: false }],
    ["uninstalled but visible", { status: "uninstalled", enabled: false, homeVisible: true }],
  ])("rejects %s", (_caseName, overrides) => {
    expect(() => moduleManifestSchema.parse({ ...schulteGridManifest, ...overrides })).toThrow();
  });

  it("rejects unknown manifest fields", () => {
    expect(() =>
      moduleManifestSchema.parse({ ...schulteGridManifest, unexpectedSetting: true }),
    ).toThrow();
  });
});

describe("moduleQuerySchema", () => {
  it("validates external query input", () => {
    expect(moduleQuerySchema.parse({ age: 8, device: "ipad", enabled: true })).toEqual({
      age: 8,
      device: "ipad",
      enabled: true,
    });
    expect(() => moduleQuerySchema.parse({ age: "8" })).toThrow();
    expect(() => moduleQuerySchema.parse({ unknownFilter: true })).toThrow();
  });
});
