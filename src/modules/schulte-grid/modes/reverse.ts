// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { defineSequenceModeStrategy } from "./helpers";

export const reverseTrainingModeStrategy = defineSequenceModeStrategy({
  id: "reverse-sequence",
  name: "倒序",
  description: "从最大数字开始，反向搜索到最小数字。",
  instructions: "按数字从大到小的顺序点击，保持稳定的反向搜索节奏。",
  resultHeadline: "倒序搜索完成",
  createTargetSequence: (values) => Object.freeze([...values].reverse()),
});
