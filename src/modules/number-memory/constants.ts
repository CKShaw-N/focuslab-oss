// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

export const NUMBER_CODE_REPOSITORY_SCHEMA_VERSION = 1 as const;
export const NUMBER_CODE_COUNT = 100;
export const NUMBER_CODE_MAX_OVERRIDES = NUMBER_CODE_COUNT;
export const NUMBER_CODE_CHOICE_COUNT = 4;
export const NUMBER_SEQUENCE_LENGTHS = [3, 4, 5, 6, 7, 8] as const;
export const NUMBER_MEMORY_TRAINING_MODES = [
  "number-to-image",
  "image-to-number",
  "sequence-forward",
  "sequence-reverse",
] as const;
