// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";
import { generationRequestSchema } from "./contracts";
import { generateLearningDraft, type LearningContentProvider } from "./generate";

const id = z.string().regex(/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,127}$/);
const modelSchema = z
  .object({
    id,
    label: z.string().trim().min(1).max(100),
    kinds: z
      .array(z.enum(["mnemonic", "language", "flashcards"]))
      .min(1)
      .max(3),
    output: z.enum(["json-schema", "json", "text"]),
    maxMaterialCharacters: z.number().int().min(1).max(6000),
    maxItems: z.number().int().min(1).max(10),
  })
  .strict();
const descriptorSchema = z
  .object({
    id,
    label: z.string().trim().min(1).max(100),
    location: z.enum(["cloud", "local"]),
    models: z.array(modelSchema).min(1).max(100),
  })
  .strict();
export type ProviderDescriptor = z.infer<typeof descriptorSchema>;
export const providerSelectionSchema = z.object({ providerId: id, modelId: id }).strict();

export interface ProviderRegistration {
  descriptor: ProviderDescriptor;
  /** Server/local-host composition only. Credentials must stay inside this closure. */
  create: (modelId: string) => LearningContentProvider;
}

/** Runtime is a trusted host setting, never taken from an HTTP request body. */
export function createProviderRegistry(
  runtime: "cloud-server" | "local-host",
  entries: readonly ProviderRegistration[],
) {
  const registrations = new Map<string, ProviderRegistration>();
  for (const entry of entries) {
    const descriptor = descriptorSchema.parse(entry.descriptor);
    if (registrations.has(descriptor.id)) throw new Error("重复的 AI 服务商编号");
    if (new Set(descriptor.models.map((model) => model.id)).size !== descriptor.models.length)
      throw new Error("重复的 AI 模型编号");
    if (runtime === "cloud-server" && descriptor.location === "local")
      throw new Error("云端部署不能注册本地模型");
    registrations.set(descriptor.id, { descriptor, create: entry.create });
  }
  return {
    /** Return only validated, copied public metadata, not configuration or factories. */
    list: () =>
      [...registrations.values()].map((entry) => descriptorSchema.parse(entry.descriptor)),
    async generate(selection: unknown, input: unknown) {
      const selected = providerSelectionSchema.parse(selection);
      const request = generationRequestSchema.parse(input);
      const entry = registrations.get(selected.providerId);
      const model = entry?.descriptor.models.find((candidate) => candidate.id === selected.modelId);
      if (!entry || !model) throw new Error("所选 AI 服务商或模型未配置");
      if (!model.kinds.includes(request.kind)) throw new Error("所选模型不支持此类学习内容");
      if (request.material.length > model.maxMaterialCharacters || request.count > model.maxItems)
        throw new Error("请求超过所选模型的内容限制");
      // No automatic provider/model fallback: a change of recipient requires a new choice.
      const provider: LearningContentProvider = {
        generate: (value, signal) => entry.create(model.id).generate(value, signal),
      };
      return generateLearningDraft(request, provider);
    },
  };
}
