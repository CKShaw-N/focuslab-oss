// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

export const SCHULTE_BASIC_GRID_SIZES = [3, 4, 5, 6] as const;

export const SCHULTE_LARGE_GRID_SIZES = [8, 10, 15] as const;

export const SCHULTE_GRID_SIZES = [
  ...SCHULTE_BASIC_GRID_SIZES,
  ...SCHULTE_LARGE_GRID_SIZES,
] as const;

export const SCHULTE_MAX_CELL_COUNT = 225 as const;

export const SCHULTE_TRAINING_MODES = [
  "standard-sequence",
  "reverse-sequence",
  "random-target",
  "odd-even-alternating",
  "color-rule",
  "alphabet-sequence",
  "number-letter-alternating",
  "distraction-free",
  "arithmetic-add-subtract",
  "arithmetic-multiply-divide",
  "arithmetic-mixed",
  "arithmetic-squares",
  "arithmetic-fractions",
] as const;

export const SCHULTE_TRAINING_MODE = SCHULTE_TRAINING_MODES[0];

export const SCHULTE_REPOSITORY_SCHEMA_VERSION = 3 as const;

export const DEFAULT_SCHULTE_SETTINGS = Object.freeze({
  enabledSizes: Object.freeze([...SCHULTE_GRID_SIZES]),
  enabledModes: Object.freeze([...SCHULTE_TRAINING_MODES]),
});
