// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

import {
  ARITHMETIC_MAX_DIFFICULTY,
  ARITHMETIC_MAX_RECORDS,
  ARITHMETIC_MIN_DIFFICULTY,
  ARITHMETIC_OPERATIONS,
  ARITHMETIC_QUESTION_OPERATIONS,
  ARITHMETIC_REPOSITORY_SCHEMA_VERSION,
} from "./constants";

export const arithmeticOperationSchema = z.enum(ARITHMETIC_OPERATIONS);
export const arithmeticQuestionOperationSchema = z.enum(ARITHMETIC_QUESTION_OPERATIONS);
export const arithmeticDifficultySchema = z
  .number()
  .int()
  .min(ARITHMETIC_MIN_DIFFICULTY)
  .max(ARITHMETIC_MAX_DIFFICULTY);

export const arithmeticSettingsSchema = z
  .object({
    operation: arithmeticOperationSchema,
    minOperand: z
      .number("最小数值请填写数字")
      .int("最小数值请填写整数")
      .min(0, "最小数值不能小于 0")
      .max(9_999, "最小数值不能超过 9999"),
    maxOperand: z
      .number("最大数值请填写数字")
      .int("最大数值请填写整数")
      .min(1, "最大数值至少为 1")
      .max(10_000, "最大数值不能超过 10000"),
    questionCount: z
      .number("题目数量请填写数字")
      .int("题目数量请填写整数")
      .min(1, "题目数量至少为 1")
      .max(100, "题目数量最多 100 题"),
    timeLimitSeconds: z
      .number("训练时间请填写数字")
      .int("训练时间请填写整数秒数")
      .min(0, "训练时间不能为负数")
      .max(1_800, "训练时间最多 1800 秒"),
    allowNegativeResults: z.boolean(),
    allowRemainders: z.boolean(),
    repeatWrongAnswers: z.boolean(),
    showHints: z.boolean(),
    startingDifficulty: arithmeticDifficultySchema,
  })
  .strict()
  .superRefine((settings, context) => {
    if (settings.minOperand > settings.maxOperand) {
      context.addIssue({
        code: "custom",
        message: "最小数值不能大于最大数值",
        path: ["minOperand"],
      });
    }
  });

export const arithmeticAnswerSchema = z
  .object({
    value: z.number().int().min(-100_000_000).max(100_000_000),
    remainder: z.number().int().min(0).max(100_000_000).nullable(),
  })
  .strict();

const integerTextSchema = z
  .string()
  .trim()
  .regex(/^-?\d+$/, "请输入整数")
  .transform((value) => Number(value));

export const arithmeticAnswerInputSchema = z
  .object({
    value: integerTextSchema,
    remainder: z
      .union([z.literal(""), integerTextSchema])
      .transform((value) => (value === "" ? null : value)),
  })
  .strict()
  .pipe(arithmeticAnswerSchema);

export const arithmeticQuestionSchema = z
  .object({
    id: z.string().trim().min(1).max(128),
    operation: arithmeticQuestionOperationSchema,
    left: z.number().int().min(-100_000_000).max(100_000_000),
    right: z.number().int().min(-100_000_000).max(100_000_000),
    answer: arithmeticAnswerSchema,
    prompt: z.string().trim().min(1).max(100),
    hint: z.string().trim().min(1).max(300),
    difficulty: arithmeticDifficultySchema,
  })
  .strict()
  .superRefine((question, context) => {
    if (question.operation === "divide" && question.right === 0) {
      context.addIssue({ code: "custom", message: "除数不能为 0", path: ["right"] });
    }
    if (question.operation !== "divide" && question.answer.remainder !== null) {
      context.addIssue({
        code: "custom",
        message: "非除法题不能包含余数",
        path: ["answer", "remainder"],
      });
    }
  });

export const arithmeticAttemptSchema = z
  .object({
    question: arithmeticQuestionSchema,
    submittedAnswer: arithmeticAnswerSchema,
    correct: z.boolean(),
    durationMs: z.number().int().min(0).max(86_400_000),
    answeredAt: z.iso.datetime(),
    retry: z.boolean(),
    note: z.string().max(2000).optional(),
  })
  .strict();

export const arithmeticSessionRecordSchema = z
  .object({
    id: z.string().trim().min(1).max(128),
    startedAt: z.iso.datetime(),
    completedAt: z.iso.datetime(),
    settings: arithmeticSettingsSchema,
    attempts: z.array(arithmeticAttemptSchema).max(300),
    completedBy: z.enum(["questions-complete", "time-limit"]),
    finalDifficulty: arithmeticDifficultySchema,
  })
  .strict();

export const arithmeticRepositoryEnvelopeSchema = z
  .object({
    schemaVersion: z.literal(ARITHMETIC_REPOSITORY_SCHEMA_VERSION),
    settings: arithmeticSettingsSchema,
    records: z.array(arithmeticSessionRecordSchema).max(ARITHMETIC_MAX_RECORDS),
  })
  .strict();

export type ArithmeticRepositoryEnvelope = z.infer<typeof arithmeticRepositoryEnvelopeSchema>;
