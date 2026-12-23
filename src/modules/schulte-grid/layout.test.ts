// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { calculateSchulteGridLayout } from "./layout";
import type { SchulteGridSize } from "./types";

const viewports = [
  { viewportWidth: 390, viewportHeight: 844 },
  { viewportWidth: 768, viewportHeight: 1024 },
  { viewportWidth: 1024, viewportHeight: 768 },
  { viewportWidth: 1366, viewportHeight: 768 },
  { viewportWidth: 1920, viewportHeight: 1080 },
] as const;

describe("calculateSchulteGridLayout", () => {
  it.each([8, 10, 15] as const)("fits every %s×%s cell inside its container", (size) => {
    viewports.forEach((viewport) => {
      const layout = calculateSchulteGridLayout({
        ...viewport,
        availableWidth: viewport.viewportWidth,
        size,
        fullscreen: false,
      });
      const occupiedSize = layout.cellSize * size + layout.gap * (size - 1) + layout.padding * 2;

      expect(layout.containerSize).toBeLessThanOrEqual(viewport.viewportWidth);
      expect(layout.cellSize).toBeGreaterThan(0);
      expect(layout.fontSize).toBeGreaterThanOrEqual(10);
      expect(occupiedSize).toBeLessThanOrEqual(layout.containerSize + 0.1);
    });
  });

  it("produces progressively denser metrics for 64, 100, and 225 cells", () => {
    const createLayout = (size: SchulteGridSize) =>
      calculateSchulteGridLayout({
        viewportWidth: 1366,
        viewportHeight: 768,
        availableWidth: 1100,
        size,
        fullscreen: false,
      });

    const size8 = createLayout(8);
    const size10 = createLayout(10);
    const size15 = createLayout(15);
    expect(size8.cellSize).toBeGreaterThan(size10.cellSize);
    expect(size10.cellSize).toBeGreaterThan(size15.cellSize);
    expect(size8.gap).toBeGreaterThan(size15.gap);
  });

  it("rejects invalid viewport input", () => {
    expect(() =>
      calculateSchulteGridLayout({
        viewportWidth: 0,
        viewportHeight: 844,
        availableWidth: 390,
        size: 15,
        fullscreen: false,
      }),
    ).toThrow();
  });
});
