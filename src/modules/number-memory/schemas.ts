// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

import {
  NUMBER_CODE_MAX_OVERRIDES,
  NUMBER_CODE_REPOSITORY_SCHEMA_VERSION,
  NUMBER_MEMORY_TRAINING_MODES,
  NUMBER_SEQUENCE_LENGTHS,
} from "./constants";

export const numberCodeValueSchema = z.number().int().min(0).max(99);
export const numberMemoryTrainingModeSchema = z.enum(NUMBER_MEMORY_TRAINING_MODES);
export const numberSequenceLengthSchema = z.coerce
  .number()
  .refine(
    (value): value is (typeof NUMBER_SEQUENCE_LENGTHS)[number] =>
      NUMBER_SEQUENCE_LENGTHS.includes(value as (typeof NUMBER_SEQUENCE_LENGTHS)[number]),
    "连续数字长度必须在 3 到 8 之间",
  );

const localAssetSchema = z.string().regex(/^\/assets\/[a-zA-Z0-9/_-]+\.(png|jpe?g|webp|gif)$/);
const emojiResourceSchema = z.string().regex(/^emoji:[^\s]{1,16}$/u, "Emoji 资源标识无效");
const secureRemoteImageSchema = z
  .url()
  .max(2_048)
  .refine((value) => value.startsWith("https://"), {
    message: "远程图片必须使用 HTTPS",
  });

export const numberCodeImageSourceSchema = z.union([
  secureRemoteImageSchema,
  localAssetSchema,
  emojiResourceSchema,
]);

export const numberCodeContentSchema = z
  .object({
    chinese: z.string().trim().min(1, "请输入中文编码").max(80),
    english: z.string().trim().min(1, "请输入英文编码").max(120),
    imageSource: numberCodeImageSourceSchema,
    action: z.string().trim().min(1, "请输入动作").max(240),
    story: z.string().trim().min(1, "请输入联想故事").max(800),
  })
  .strict();

export const numberCodeOverrideSchema = numberCodeContentSchema.extend({
  number: numberCodeValueSchema,
  updatedAt: z.iso.datetime(),
});

export const numberCodeUpdateSchema = numberCodeContentSchema.extend({
  number: numberCodeValueSchema,
});

const uniqueOverrideNumbers = (
  overrides: readonly { readonly number: number }[],
  context: z.RefinementCtx,
) => {
  if (new Set(overrides.map((override) => override.number)).size !== overrides.length) {
    context.addIssue({ code: "custom", message: "每个数字只能有一条自定义编码" });
  }
};

export const numberCodeRepositoryEnvelopeSchema = z
  .object({
    schemaVersion: z.literal(NUMBER_CODE_REPOSITORY_SCHEMA_VERSION),
    overrides: z.array(numberCodeOverrideSchema).max(NUMBER_CODE_MAX_OVERRIDES),
  })
  .strict()
  .superRefine((value, context) => uniqueOverrideNumbers(value.overrides, context));

export const numberCodeExportBundleSchema = z
  .object({
    schemaVersion: z.literal(NUMBER_CODE_REPOSITORY_SCHEMA_VERSION),
    exportedAt: z.iso.datetime(),
    overrides: z.array(numberCodeOverrideSchema).max(NUMBER_CODE_MAX_OVERRIDES),
  })
  .strict()
  .superRefine((value, context) => uniqueOverrideNumbers(value.overrides, context));

export const numberSequenceAnswerSchema = z
  .string()
  .trim()
  .min(1, "请输入数字序列")
  .max(64)
  .regex(/^\d{1,2}(?:[\s,，、]+\d{1,2})*$/, "请使用空格或逗号分隔 0 到 99")
  .transform((value, context) => {
    const values = value.split(/[\s,，、]+/).map(Number);
    if (values.some((candidate) => !numberCodeValueSchema.safeParse(candidate).success)) {
      context.addIssue({ code: "custom", message: "每个数字必须在 0 到 99 之间" });
      return z.NEVER;
    }
    return values;
  });

export type NumberCodeRepositoryEnvelope = z.infer<typeof numberCodeRepositoryEnvelopeSchema>;
