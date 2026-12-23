// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

export const visualThemeSchema = z.enum(["focus-rail", "performance-matrix"]);

export type VisualTheme = z.infer<typeof visualThemeSchema>;

export const DEFAULT_VISUAL_THEME: VisualTheme = "focus-rail";
