// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { SchulteCellTone, SchulteTrainingCell } from "../types";

import { ascendingSequence, defineSequenceModeStrategy } from "./helpers";

const COLOR_RULES: ReadonlyArray<{
  readonly tone: SchulteCellTone;
  readonly marker: string;
  readonly name: string;
}> = [
  { tone: "blue", marker: "●", name: "蓝色圆点" },
  { tone: "coral", marker: "▲", name: "珊瑚色三角" },
  { tone: "gold", marker: "◆", name: "金色菱形" },
  { tone: "teal", marker: "■", name: "青绿色方块" },
];

function createColorContent(value: number): SchulteTrainingCell {
  const rule = COLOR_RULES[(value - 1) % COLOR_RULES.length]!;
  return Object.freeze({
    value,
    label: `${rule.marker}${value}`,
    accessibleLabel: `${rule.name} ${value}`,
    tone: rule.tone,
  });
}

export const colorRuleTrainingModeStrategy = defineSequenceModeStrategy({
  id: "color-rule",
  name: "颜色规则",
  description: "同时识别颜色、符号和数字，不把颜色作为唯一线索。",
  instructions: "按照目标提示寻找相同的颜色、符号和数字；每个颜色都有对应符号和文字说明。",
  resultHeadline: "颜色与符号规则完成",
  contentFor: createColorContent,
  createTargetSequence: ascendingSequence,
});
