// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { defineSequenceModeStrategy, shuffleValues } from "./helpers";

export const randomTargetTrainingModeStrategy = defineSequenceModeStrategy({
  id: "random-target",
  name: "随机目标",
  description: "目标次序每次随机生成，减少对固定顺序的依赖。",
  instructions: "按照上方显示的随机目标逐个寻找，不需要遵循数字大小。",
  resultHeadline: "随机目标搜索完成",
  createTargetSequence: (values, random) => shuffleValues(values, random),
});
