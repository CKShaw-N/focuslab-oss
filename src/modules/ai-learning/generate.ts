// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import {
  generationRequestSchema,
  parseGeneratedContent,
  type GenerationRequest,
} from "./contracts";

/** Implement only in a server-side adapter; no provider credentials belong in this core. */
export interface LearningContentProvider {
  generate(request: GenerationRequest, signal: AbortSignal): Promise<string>;
}

export class LearningGenerationError extends Error {
  constructor(readonly code: "invalid-input" | "unavailable" | "invalid-output" | "timeout") {
    super(
      {
        "invalid-input": "请检查材料、条目数量，并确认同意发送材料。",
        unavailable: "AI 服务暂不可用，请稍后手动重试。",
        "invalid-output": "生成内容未通过格式校验，未保存。",
        timeout: "生成超时，未自动重试。",
      }[code],
    );
  }
}

/** One explicit attempt; no persistence, retry, logs, or network implementation here. */
export async function generateLearningDraft(input: unknown, provider: LearningContentProvider) {
  const parsed = generationRequestSchema.safeParse(input);
  if (!parsed.success) throw new LearningGenerationError("invalid-input");
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const raw = await Promise.race([
      provider.generate(parsed.data, controller.signal),
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new LearningGenerationError("timeout"));
        }, 30000);
      }),
    ]);
    try {
      return {
        status: "unreviewed" as const,
        content: parseGeneratedContent(raw, parsed.data),
        notice: "AI 生成内容可能有误，请核对并编辑后再保存。",
      };
    } catch {
      throw new LearningGenerationError("invalid-output");
    }
  } catch (cause) {
    if (controller.signal.aborted) throw new LearningGenerationError("timeout");
    if (cause instanceof LearningGenerationError) throw cause;
    // Never expose provider errors, which may contain credentials or submitted material.
    throw new LearningGenerationError("unavailable");
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
