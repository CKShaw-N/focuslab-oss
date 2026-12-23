// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { join } from "node:path";
import { z } from "zod";
import { generationRequestSchema } from "@/modules/ai-learning/contracts";
import { providerSelectionSchema } from "@/modules/ai-learning/providers";
import { secureJson } from "@/lib/http-security";
import { canAccessPortalSession } from "@/services/identity/portal-access";
import { isLoopbackAppRequest, readLocalAiRegistry } from "@/services/ai-learning/local-runtime";
import { withLocalAiBudget } from "@/services/ai-learning/local-budget";

export const runtime = "nodejs";
const requestSchema = z
  .object({ selection: providerSelectionSchema, request: generationRequestSchema })
  .strict();

export async function GET(request: Request) {
  if (!(await canAccessPortalSession("parent")))
    return secureJson({ error: "请先验证监护人身份" }, { status: 403 });
  try {
    const registry = isLoopbackAppRequest(request) ? readLocalAiRegistry() : null;
    return secureJson({
      models:
        registry
          ?.list()
          .flatMap((provider) =>
            provider.models.map((model) => ({
              id: model.id,
              label: `${provider.label} · ${model.label}`,
              recipient: "本机 Ollama",
            })),
          ) ?? [],
    });
  } catch {
    return secureJson({ error: "本机模型配置无效，请检查服务端设置" }, { status: 503 });
  }
}

export async function POST(request: Request) {
  if (!(await canAccessPortalSession("parent")))
    return secureJson({ error: "请先验证监护人身份" }, { status: 403 });
  const origin = request.headers.get("origin");
  if (
    !isLoopbackAppRequest(request) ||
    origin !== new URL(request.url).origin ||
    request.headers.get("sec-fetch-site") === "cross-site"
  )
    return secureJson({ error: "仅允许本机同源请求" }, { status: 403 });
  if (!/^application\/json(?:;.*)?$/i.test(request.headers.get("content-type") ?? ""))
    return secureJson({ error: "请使用 JSON 请求" }, { status: 415 });
  try {
    const registry = readLocalAiRegistry();
    if (!registry) return secureJson({ error: "尚未启用本机模型" }, { status: 503 });
    if (!request.body) return secureJson({ error: "请求内容为空" }, { status: 400 });
    const reader = request.body.getReader();
    let raw = "";
    let bytes = 0;
    const decoder = new TextDecoder("utf-8", { fatal: true });
    try {
      while (true) {
        const chunk = await reader.read();
        if (chunk.done) break;
        bytes += chunk.value.byteLength;
        if (bytes > 32 * 1024) return secureJson({ error: "请求内容过大" }, { status: 413 });
        raw += decoder.decode(chunk.value, { stream: true });
      }
      raw += decoder.decode();
    } finally {
      await reader.cancel().catch(() => undefined);
      reader.releaseLock();
    }
    let parsed;
    try {
      parsed = requestSchema.safeParse(JSON.parse(raw));
    } catch {
      return secureJson({ error: "请求格式无效" }, { status: 400 });
    }
    if (!parsed.success) return secureJson({ error: "请检查资料及发送确认" }, { status: 400 });
    const selection = parsed.data.selection;
    const provider = registry.list().find((entry) => entry.id === selection.providerId);
    if (!provider?.models.some((model) => model.id === selection.modelId))
      return secureJson({ error: "所选模型未配置" }, { status: 400 });
    const draft = await withLocalAiBudget(join(process.cwd(), "outputs", "local-ai"), () =>
      registry.generate(selection, parsed.data.request),
    );
    return secureJson(draft.content);
  } catch {
    return secureJson(
      { error: "生成未完成：请检查模型、每日限额或本机调用锁。未自动重试。" },
      { status: 503 },
    );
  }
}
