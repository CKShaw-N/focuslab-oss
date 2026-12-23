// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useEffect, useState, type RefObject } from "react";

import {
  calculateSchulteGridLayout,
  type SchulteGridLayout,
  type SchulteGridSize,
} from "@/modules/schulte-grid";

export function useSchulteGridLayout(
  stageRef: RefObject<HTMLDivElement | null>,
  size: SchulteGridSize,
  fullscreen: boolean,
  focusMode = false,
): SchulteGridLayout | null {
  const [layout, setLayout] = useState<SchulteGridLayout | null>(null);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return undefined;

    const updateLayout = () => {
      const viewport = window.visualViewport;
      const measuredWidth = stage.getBoundingClientRect().width;
      const measuredHeight = stage.getBoundingClientRect().height;
      setLayout(
        calculateSchulteGridLayout({
          viewportWidth: viewport?.width ?? window.innerWidth,
          viewportHeight:
            focusMode && measuredHeight > 0
              ? Math.max(1, measuredHeight - 10) + 190
              : (viewport?.height ?? window.innerHeight),
          availableWidth: measuredWidth > 0 ? measuredWidth : window.innerWidth,
          size,
          fullscreen: fullscreen || focusMode,
        }),
      );
    };

    updateLayout();
    const resizeObserver =
      typeof ResizeObserver === "undefined" ? null : new ResizeObserver(updateLayout);
    resizeObserver?.observe(stage);
    window.addEventListener("resize", updateLayout);
    window.visualViewport?.addEventListener("resize", updateLayout);

    return () => {
      resizeObserver?.disconnect();
      window.removeEventListener("resize", updateLayout);
      window.visualViewport?.removeEventListener("resize", updateLayout);
    };
  }, [fullscreen, focusMode, size, stageRef]);

  return layout;
}
