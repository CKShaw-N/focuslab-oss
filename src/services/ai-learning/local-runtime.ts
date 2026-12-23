// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { createProviderRegistry } from "@/modules/ai-learning/providers";
import { createOllamaRegistration } from "./ollama-provider";

/** Deployment-owned settings only. The browser never supplies endpoints or provider secrets. */
export function readLocalAiRegistry(environment: NodeJS.ProcessEnv = process.env) {
  if (environment.VERCEL || environment.FOCUSLAB_AI_LOCAL_ENABLED !== "true") return null;
  const models = (environment.FOCUSLAB_AI_OLLAMA_MODELS ?? "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  if (!models.length) return null;
  return createProviderRegistry("local-host", [
    createOllamaRegistration("local-host", {
      models,
      endpoint: environment.FOCUSLAB_AI_OLLAMA_ENDPOINT ?? "http://127.0.0.1:11434",
    }),
  ]);
}

export function isLoopbackAppRequest(request: Request): boolean {
  try {
    return ["localhost", "127.0.0.1", "[::1]"].includes(new URL(request.url).hostname);
  } catch {
    return false;
  }
}
