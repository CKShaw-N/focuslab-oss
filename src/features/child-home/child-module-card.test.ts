import { describe, expect, it } from "vitest";

import { moduleIcon } from "./child-module-card";

describe("moduleIcon", () => {
  it("uses a glyph included by the current icon font for number memory", () => {
    expect(moduleIcon("number-memory")).toBe("brain");
  });
});
