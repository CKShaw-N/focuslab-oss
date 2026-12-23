// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import {
  createSchulteArithmeticRound,
  SCHULTE_ARITHMETIC_KINDS,
  SCHULTE_ARITHMETIC_LABELS,
} from "../arithmetic";
import type { SchulteTrainingMode, TrainingModeStrategy } from "../types";
import { standardTrainingModeStrategy } from "./standard";

export function isArithmeticMode(mode: SchulteTrainingMode): boolean {
  return mode.startsWith("arithmetic-");
}

export const arithmeticTrainingModeStrategies: readonly TrainingModeStrategy[] =
  SCHULTE_ARITHMETIC_KINDS.map((kind) => ({
    ...standardTrainingModeStrategy,
    id: `arithmetic-${kind}`,
    name: `算术·${SCHULTE_ARITHMETIC_LABELS[kind]}`,
    description: "先算出答案，再按答案从小到大点击。首版开放 3×3。",
    instructions: "按答案 1–9 的顺序点击算式；同一个答案仅出现一次。首版仅支持 3×3。",
    createRound: (size, random) => createSchulteArithmeticRound(size, kind, random),
    createResult: (analysis) => ({
      ...standardTrainingModeStrategy.createResult(analysis),
      headline: `${SCHULTE_ARITHMETIC_LABELS[kind]}训练完成`,
    }),
  }));
