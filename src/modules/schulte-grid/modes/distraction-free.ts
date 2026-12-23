// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { ascendingSequence, defineSequenceModeStrategy } from "./helpers";

export const distractionFreeTrainingModeStrategy = defineSequenceModeStrategy({
  id: "distraction-free",
  name: "无干扰",
  description: "训练时只保留目标和棋盘，减少次要信息。",
  instructions: "按数字从小到大点击；训练中界面会隐藏计时、错误和进度信息。",
  resultHeadline: "无干扰训练完成",
  distractionFree: true,
  createTargetSequence: ascendingSequence,
});
