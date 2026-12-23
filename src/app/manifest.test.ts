// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { existsSync } from "node:fs";
import { join } from "node:path";

import manifest from "./manifest";

describe("web app manifest", () => {
  it("opens the child home full screen", () => {
    const value = manifest();
    expect(value.start_url).toBe("/child");
    expect(value.display).toBe("standalone");
    expect(value.short_name).toBe("专注成长");
  });

  it("points only at icons that exist in public/", () => {
    const icons = manifest().icons ?? [];
    expect(icons.some((icon) => icon.purpose === "maskable")).toBe(true);
    for (const icon of icons) {
      expect(existsSync(join(process.cwd(), "public", icon.src))).toBe(true);
    }
  });
});
