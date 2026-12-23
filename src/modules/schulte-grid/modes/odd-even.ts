// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { defineSequenceModeStrategy } from "./helpers";

function createOddEvenSequence(values: readonly number[]): readonly number[] {
  const odds = values.filter((value) => value % 2 === 1);
  const evens = values.filter((value) => value % 2 === 0).reverse();
  const sequence: number[] = [];
  const pairCount = Math.max(odds.length, evens.length);
  for (let index = 0; index < pairCount; index += 1) {
    const odd = odds[index];
    const even = evens[index];
    if (odd !== undefined) sequence.push(odd);
    if (even !== undefined) sequence.push(even);
  }
  return Object.freeze(sequence);
}

export const oddEvenTrainingModeStrategy = defineSequenceModeStrategy({
  id: "odd-even-alternating",
  name: "奇偶交替",
  description: "奇数向上、偶数向下交替搜索。",
  instructions: "依次点击最小剩余奇数和最大剩余偶数，例如 1、8、3、6。",
  resultHeadline: "奇偶切换完成",
  createTargetSequence: createOddEvenSequence,
});
