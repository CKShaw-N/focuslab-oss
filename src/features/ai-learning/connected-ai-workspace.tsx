// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import { useEffect, useState } from "react";
import { z } from "zod";
import type { GenerationRequest } from "@/modules/ai-learning/contracts";
import { AiLearningWorkspace, type LearningModelOption } from "./ai-learning-workspace";

async function generate(modelId: string, request: GenerationRequest): Promise<unknown> {
  const response = await fetch("/api/ai-learning", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ selection: { providerId: "ollama", modelId }, request }),
    signal: AbortSignal.timeout(35000),
  });
  if (!response.ok) throw new Error("生成未完成");
  return response.json();
}

export function ConnectedAiWorkspace() {
  const [models, setModels] = useState<LearningModelOption[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/ai-learning", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error();
        const data = z
          .object({
            models: z
              .array(z.object({ id: z.string(), label: z.string(), recipient: z.string() }))
              .max(100),
          })
          .parse(await response.json());
        if (!controller.signal.aborted) setModels(data.models);
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setError(true);
          setModels([]);
        }
      });
    return () => controller.abort();
  }, []);
  if (!models) return <p role="status">正在检查模型连接配置…</p>;
  return (
    <>
      {error ? (
        <p role="alert">模型配置读取失败，请确认监护人登录状态及本机配置后刷新。未发送学习资料。</p>
      ) : null}
      <AiLearningWorkspace models={models} {...(models.length ? { generate } : {})} />
    </>
  );
}
