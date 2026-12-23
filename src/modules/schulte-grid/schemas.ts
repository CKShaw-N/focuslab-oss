// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

import {
  SCHULTE_GRID_SIZES,
  SCHULTE_MAX_CELL_COUNT,
  SCHULTE_REPOSITORY_SCHEMA_VERSION,
  SCHULTE_TRAINING_MODES,
} from "./constants";

export const schulteGridSizeSchema = z.union([
  z.literal(SCHULTE_GRID_SIZES[0]),
  z.literal(SCHULTE_GRID_SIZES[1]),
  z.literal(SCHULTE_GRID_SIZES[2]),
  z.literal(SCHULTE_GRID_SIZES[3]),
  z.literal(SCHULTE_GRID_SIZES[4]),
  z.literal(SCHULTE_GRID_SIZES[5]),
  z.literal(SCHULTE_GRID_SIZES[6]),
]);

export const schulteGridLayoutInputSchema = z
  .object({
    viewportWidth: z.number().finite().positive().max(10_000),
    viewportHeight: z.number().finite().positive().max(10_000),
    availableWidth: z.number().finite().positive().max(10_000),
    size: schulteGridSizeSchema,
    fullscreen: z.boolean(),
  })
  .strict();

export const schulteTrainingModeSchema = z.enum(SCHULTE_TRAINING_MODES);

export const schulteSettingsSchema = z
  .object({
    enabledSizes: z
      .array(schulteGridSizeSchema)
      .min(1, "至少需要启用一个尺寸")
      .refine((sizes) => new Set(sizes).size === sizes.length, "启用尺寸不能重复"),
    enabledModes: z
      .array(schulteTrainingModeSchema)
      .min(1, "至少需要启用一种训练模式")
      .refine((modes) => new Set(modes).size === modes.length, "启用模式不能重复"),
  })
  .strict();

export const schulteRecordIdSchema = z.string().trim().min(1).max(128);
export const schulteCompletedAtSchema = z.iso.datetime();

export const schulteFatigueTrendSchema = z.union([
  z.literal("faster"),
  z.literal("stable"),
  z.literal("slower"),
]);

export const schulteErrorPositionSchema = z
  .object({
    targetIndex: z
      .number()
      .int()
      .nonnegative()
      .max(SCHULTE_MAX_CELL_COUNT - 1),
    targetLabel: z.string().trim().min(1).max(64),
    errors: z.number().int().positive(),
  })
  .strict();

export const schulteTrainingAnalysisSchema = z
  .object({
    clickIntervalsMs: z.array(z.number().int().nonnegative()).max(SCHULTE_MAX_CELL_COUNT),
    firstHalfAverageMs: z.number().int().nonnegative(),
    secondHalfAverageMs: z.number().int().nonnegative(),
    fatigueChangePercent: z.number().finite().min(-100),
    fatigueTrend: schulteFatigueTrendSchema,
    errorPositions: z.array(schulteErrorPositionSchema).max(SCHULTE_MAX_CELL_COUNT),
    interruptionCount: z.number().int().nonnegative(),
  })
  .strict();

export const schulteTrainingRecordSchema = z
  .object({
    id: schulteRecordIdSchema,
    moduleId: z.literal("schulte-grid"),
    mode: schulteTrainingModeSchema,
    gridSize: schulteGridSizeSchema,
    gridOrder: z.array(z.number().int().positive()).max(SCHULTE_MAX_CELL_COUNT),
    startedAt: z.iso.datetime(),
    completedAt: schulteCompletedAtSchema,
    durationMs: z.number().int().nonnegative(),
    errors: z.number().int().nonnegative(),
    correctClicks: z.number().int().positive().max(SCHULTE_MAX_CELL_COUNT),
    accuracy: z.number().min(0).max(100),
    averageClickMs: z.number().int().nonnegative(),
    slowestClickMs: z.number().int().nonnegative(),
    clickIntervalsMs: z.array(z.number().int().nonnegative()).max(SCHULTE_MAX_CELL_COUNT),
    targetSequence: z.array(z.number().int().positive()).max(SCHULTE_MAX_CELL_COUNT),
    errorTargetIndexes: z
      .array(
        z
          .number()
          .int()
          .nonnegative()
          .max(SCHULTE_MAX_CELL_COUNT - 1),
      )
      .max(10_000),
    interruptionCount: z.number().int().nonnegative(),
    analysis: schulteTrainingAnalysisSchema,
  })
  .strict()
  .superRefine((record, context) => {
    const expectedCount = record.gridSize * record.gridSize;
    const expectedNumbers = Array.from({ length: expectedCount }, (_, index) => index + 1);
    const sortedGrid = [...record.gridOrder].sort((left, right) => left - right);
    const sortedTargets = [...record.targetSequence].sort((left, right) => left - right);

    if (
      record.gridOrder.length !== expectedCount ||
      sortedGrid.some((value, index) => value !== expectedNumbers[index])
    ) {
      context.addIssue({
        code: "custom",
        message: "方格记录必须包含完整且不重复的数字",
        path: ["gridOrder"],
      });
    }
    if (
      record.targetSequence.length !== expectedCount ||
      sortedTargets.some((value, index) => value !== expectedNumbers[index])
    ) {
      context.addIssue({
        code: "custom",
        message: "目标序列必须包含完整且不重复的目标",
        path: ["targetSequence"],
      });
    }
    if (record.correctClicks !== expectedCount) {
      context.addIssue({
        code: "custom",
        message: "完成记录的正确点击数必须等于单元格数量",
        path: ["correctClicks"],
      });
    }
    if (record.clickIntervalsMs.length !== expectedCount) {
      context.addIssue({
        code: "custom",
        message: "点击间隔数量必须等于单元格数量",
        path: ["clickIntervalsMs"],
      });
    }
    if (
      record.analysis.clickIntervalsMs.length !== record.clickIntervalsMs.length ||
      record.analysis.clickIntervalsMs.some(
        (value, index) => value !== record.clickIntervalsMs[index],
      )
    ) {
      context.addIssue({
        code: "custom",
        message: "分析中的点击间隔必须与训练记录一致",
        path: ["analysis", "clickIntervalsMs"],
      });
    }
    if (record.analysis.interruptionCount !== record.interruptionCount) {
      context.addIssue({
        code: "custom",
        message: "分析中的中断次数必须与训练记录一致",
        path: ["analysis", "interruptionCount"],
      });
    }
  });

export const schulteRepositoryEnvelopeSchema = z
  .object({
    schemaVersion: z.literal(SCHULTE_REPOSITORY_SCHEMA_VERSION),
    settings: schulteSettingsSchema,
    records: z.array(schulteTrainingRecordSchema).max(500),
  })
  .strict();

export type SchulteRepositoryEnvelope = z.infer<typeof schulteRepositoryEnvelopeSchema>;
