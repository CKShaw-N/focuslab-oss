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
    minOperand: z.number().int().min(0).max(9_999),
    maxOperand: z.number().int().min(1).max(10_000),
    questionCount: z.number().int().min(1).max(100),
    timeLimitSeconds: z.number().int().min(0).max(1_800),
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
