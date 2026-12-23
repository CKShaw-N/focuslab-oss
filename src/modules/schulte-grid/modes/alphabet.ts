// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { SchulteTrainingCell } from "../types";

import { ascendingSequence, defineSequenceModeStrategy } from "./helpers";

export function numberToAlphabetLabel(input: number): string {
  let value = input;
  let label = "";
  while (value > 0) {
    value -= 1;
    label = String.fromCharCode(65 + (value % 26)) + label;
    value = Math.floor(value / 26);
  }
  return label;
}

function createAlphabetContent(value: number): SchulteTrainingCell {
  const label = numberToAlphabetLabel(value);
  return Object.freeze({ value, label, accessibleLabel: `字母 ${label}` });
}

export const alphabetTrainingModeStrategy = defineSequenceModeStrategy({
  id: "alphabet-sequence",
  name: "字母",
  description: "按 A、B、C 到多字母标签的顺序搜索。",
  instructions: "按照英文字母顺序点击；超过 Z 后继续使用 AA、AB 等标签。",
  resultHeadline: "字母搜索完成",
  contentFor: createAlphabetContent,
  createTargetSequence: ascendingSequence,
});
