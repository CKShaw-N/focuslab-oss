// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { ascendingSequence, defineSequenceModeStrategy } from "./helpers";

export const standardTrainingModeStrategy = defineSequenceModeStrategy({
  id: "standard-sequence",
  name: "标准顺序",
  description: "从最小目标开始，按顺序完成整个方格。",
  instructions: "按数字从小到大的顺序点击。看准当前目标，再开始计时。",
  resultHeadline: "顺序搜索完成",
  createTargetSequence: ascendingSequence,
});
