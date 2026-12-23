// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { SchulteTrainingCell } from "../types";

import { numberToAlphabetLabel } from "./alphabet";
import { ascendingSequence, defineSequenceModeStrategy } from "./helpers";

function createNumberLetterContent(value: number): SchulteTrainingCell {
  const position = Math.ceil(value / 2);
  const isNumber = value % 2 === 1;
  const label = isNumber ? String(position) : numberToAlphabetLabel(position);
  return Object.freeze({
    value,
    label,
    accessibleLabel: isNumber ? `数字 ${label}` : `字母 ${label}`,
  });
}

export const numberLetterTrainingModeStrategy = defineSequenceModeStrategy({
  id: "number-letter-alternating",
  name: "数字字母交替",
  description: "在数字与字母之间连续切换。",
  instructions: "按 1、A、2、B、3、C 的交替顺序点击。",
  resultHeadline: "数字字母切换完成",
  contentFor: createNumberLetterContent,
  createTargetSequence: ascendingSequence,
});
