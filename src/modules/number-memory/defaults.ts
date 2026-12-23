// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { numberCodeContentSchema } from "./schemas";
import type { NumberCode, NumberCodeContent, NumberCodeOverride } from "./types";

interface DigitAnchor {
  readonly action: string;
  readonly chinese: string;
  readonly emoji: string;
  readonly english: string;
}

const DIGIT_ANCHORS: readonly DigitAnchor[] = [
  { chinese: "足球", english: "football", emoji: "⚽", action: "滚过草地" },
  { chinese: "蜡烛", english: "candle", emoji: "🕯️", action: "点亮房间" },
  { chinese: "天鹅", english: "swan", emoji: "🦢", action: "游过湖面" },
  { chinese: "耳朵", english: "ear", emoji: "👂", action: "听见歌声" },
  { chinese: "帆船", english: "sailboat", emoji: "⛵", action: "乘风前进" },
  { chinese: "钩子", english: "hook", emoji: "🪝", action: "勾住礼物" },
  { chinese: "大象", english: "elephant", emoji: "🐘", action: "喷出水花" },
  { chinese: "斧头", english: "axe", emoji: "🪓", action: "劈开木头" },
  { chinese: "雪人", english: "snowman", emoji: "⛄", action: "挥手微笑" },
  { chinese: "气球", english: "balloon", emoji: "🎈", action: "飞上天空" },
] as const;

function requireAnchor(index: number): DigitAnchor {
  const anchor = DIGIT_ANCHORS[index];
  if (!anchor) throw new Error(`Missing digit anchor ${index}`);
  return anchor;
}

function createSystemContent(number: number): NumberCodeContent {
  const tens = requireAnchor(Math.floor(number / 10));
  const ones = requireAnchor(number % 10);
  const label = String(number).padStart(2, "0");
  return numberCodeContentSchema.parse({
    chinese: `${tens.chinese}和${ones.chinese}`,
    english: `${tens.english} and ${ones.english}`,
    imageSource: `emoji:${tens.emoji}${ones.emoji}`,
    action: `${tens.chinese}${tens.action}，${ones.chinese}${ones.action}`,
    story: `数字 ${label}：想象${tens.chinese}${tens.action}，随后遇见${ones.chinese}正在${ones.action}。`,
  });
}

export const SYSTEM_NUMBER_CODES: readonly NumberCode[] = Object.freeze(
  Array.from({ length: 100 }, (_, number) =>
    Object.freeze({
      number,
      ...createSystemContent(number),
      source: "system" as const,
      updatedAt: null,
    }),
  ),
);

export function resolveNumberCodes(
  overrides: readonly NumberCodeOverride[],
): readonly NumberCode[] {
  const overridesByNumber = new Map(overrides.map((override) => [override.number, override]));
  return Object.freeze(
    SYSTEM_NUMBER_CODES.map((systemCode) => {
      const override = overridesByNumber.get(systemCode.number);
      if (!override) return systemCode;
      return Object.freeze({
        number: override.number,
        chinese: override.chinese,
        english: override.english,
        imageSource: override.imageSource,
        action: override.action,
        story: override.story,
        source: "custom" as const,
        updatedAt: override.updatedAt,
      });
    }),
  );
}
