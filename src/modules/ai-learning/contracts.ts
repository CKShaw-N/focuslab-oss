// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

const text = (max: number) => z.string().trim().min(1).max(max);
export const generationRequestSchema = z
  .object({
    kind: z.enum(["mnemonic", "language", "flashcards"]),
    material: text(6000),
    language: text(80),
    level: z.enum(["beginner", "intermediate", "advanced"]),
    count: z.number().int().min(1).max(10),
    consentToSend: z.literal(true),
  })
  .strict();
export type GenerationRequest = z.infer<typeof generationRequestSchema>;

export const generatedContentSchema = z.discriminatedUnion("kind", [
  z
    .object({
      kind: z.literal("mnemonic"),
      title: text(80),
      items: z
        .array(
          z
            .object({
              concept: text(300),
              explanation: text(1500),
              recallQuestion: text(500),
            })
            .strict(),
        )
        .min(1)
        .max(10),
    })
    .strict(),
  z
    .object({
      kind: z.literal("language"),
      title: text(80),
      items: z
        .array(
          z
            .object({
              expression: text(300),
              meaning: text(500),
              example: text(500),
              practiceQuestion: text(500),
              answer: text(1000),
            })
            .strict(),
        )
        .min(1)
        .max(10),
    })
    .strict(),
  z
    .object({
      kind: z.literal("flashcards"),
      title: text(80),
      items: z
        .array(
          z
            .object({
              frontText: text(1000),
              backText: text(2000),
              mnemonicHint: z.string().trim().max(500),
            })
            .strict(),
        )
        .min(1)
        .max(10),
    })
    .strict(),
]);
export type GeneratedContent = z.infer<typeof generatedContentSchema>;
export const MAX_GENERATED_BYTES = 96 * 1024;

/** Provider output is untrusted data, never HTML, executable code, or tool instructions. */
export function parseGeneratedContent(raw: string, request: GenerationRequest): GeneratedContent {
  const validatedRequest = generationRequestSchema.parse(request);
  if (new TextEncoder().encode(raw).byteLength > MAX_GENERATED_BYTES)
    throw new Error("AI 返回内容过大");
  const result = generatedContentSchema.parse(JSON.parse(raw) as unknown);
  if (result.kind !== validatedRequest.kind) throw new Error("AI 返回的内容类型不匹配");
  if (result.items.length !== validatedRequest.count) throw new Error("AI 返回的条目数量不匹配");
  return result;
}
