// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { childAudienceSchema, viewportWidthSchema } from "./schemas";
import type { ChildAudience } from "./types";

export const DEFAULT_CHILD_AGE = 8;

export function deviceFromViewportWidth(input: unknown): ChildAudience["device"] {
  const width = viewportWidthSchema.parse(input);
  if (width <= 430) return "iphone";
  if (width <= 1024) return "ipad";
  return "desktop";
}

export function createDefaultChildAudience(viewportWidth: unknown): ChildAudience {
  return childAudienceSchema.parse({
    age: DEFAULT_CHILD_AGE,
    device: deviceFromViewportWidth(viewportWidth),
    parentAllowedModuleIds: null,
  });
}
