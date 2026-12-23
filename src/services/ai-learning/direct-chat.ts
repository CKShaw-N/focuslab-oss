// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";
export const chatProtocolSchema = z.enum(["compatible", "ollama", "anthropic", "gemini"]);
export type ChatProtocol = z.infer<typeof chatProtocolSchema>;
export function geminiModelName(value: string) {
  return z
    .string()
    .regex(/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,199}$/)
    .parse(value.trim().replace(/^models\//, ""));
}

export interface ChatConnection {
  endpoint: string;
  model: string;
  key: string;
  protocol?: ChatProtocol;
}
export interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

export function chatEndpoint(
  input: string,
  pageProtocol = "https:",
  protocol: ChatProtocol = "compatible",
): string {
  chatProtocolSchema.parse(protocol);
  const url = new URL(input.trim());
  const local = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.username || url.password || url.search || url.hash)
    throw new Error("接口地址不能包含账号、参数或片段");
  if (url.protocol !== "https:" && !(url.protocol === "http:" && local && pageProtocol === "http:"))
    throw new Error("请使用 HTTPS 接口；HTTP 本地模型只能从本地 HTTP 页面连接");
  let pathname = url.pathname.replace(/\/+$/, "");
  if (
    protocol !== "gemini" &&
    (pathname.endsWith("/v1beta") || pathname.includes(":generateContent"))
  )
    throw new Error("请切换 Gemini 原生协议");
  if (protocol === "gemini") {
    if (
      /\/(?:api(?:\/chat)?|chat\/completions|v1\/messages)$/.test(pathname) ||
      pathname.includes("/models/") ||
      pathname.includes(":")
    )
      throw new Error("Gemini 请填写根地址或 /v1beta，模型单独填写");
    if (!/\/v1(?:beta)?$/.test(pathname)) pathname += "/v1beta";
  } else if (protocol === "anthropic") {
    if (
      pathname.endsWith("/api") ||
      pathname.endsWith("/api/chat") ||
      pathname.endsWith("/chat/completions")
    )
      throw new Error("Claude 原生接口请填写根地址、/v1 或 /v1/messages");
    if (pathname.endsWith("/v1")) pathname += "/messages";
    else if (!pathname.endsWith("/v1/messages")) pathname += "/v1/messages";
  } else if (protocol === "ollama") {
    if (
      pathname.endsWith("/v1") ||
      pathname.endsWith("/chat/completions") ||
      pathname.endsWith("/v1/messages")
    )
      throw new Error("Ollama 原生接口请填写根地址或 /api/chat");
    if (pathname.endsWith("/api")) pathname += "/chat";
    else if (!pathname.endsWith("/api/chat")) pathname += "/api/chat";
  } else {
    if (
      pathname.endsWith("/api") ||
      pathname.endsWith("/api/chat") ||
      pathname.endsWith("/v1/messages")
    )
      throw new Error("请切换对应的原生协议");
    if (!pathname.endsWith("/chat/completions")) pathname += "/chat/completions";
  }
  url.pathname = pathname;
  return url.href;
}

/** Browser-only transport. Never proxies the user's key through our server. */
export async function sendDirectChat(
  connection: ChatConnection,
  messages: ChatMessage[],
  signal: AbortSignal,
  request: typeof fetch = fetch,
  protocol = "https:",
): Promise<string> {
  const baseEndpoint = chatEndpoint(connection.endpoint, protocol, connection.protocol);
  const model = z.string().trim().min(1).max(200).parse(connection.model);
  const endpoint =
    connection.protocol === "gemini"
      ? `${baseEndpoint}/models/${encodeURIComponent(geminiModelName(model))}:generateContent`
      : baseEndpoint;
  const key = z
    .string()
    .max(4096)
    .regex(/^[\x20-\x7e]*$/)
    .parse(connection.key.trim());
  if ((connection.protocol === "anthropic" || connection.protocol === "gemini") && !key)
    throw new Error("所选原生接口需要 API Key");
  const history = z
    .array(
      z
        .object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(20000) })
        .strict(),
    )
    .min(1)
    .max(40)
    .parse(messages);
  if (history.reduce((sum, m) => sum + m.content.length, 0) > 60000)
    throw new Error("对话过长，请清空后开始新对话");
  try {
    const response = await request(endpoint, {
      method: "POST",
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      referrerPolicy: "no-referrer",
      signal,
      headers: {
        "Content-Type": "application/json",
        ...(connection.protocol === "anthropic"
          ? {
              "x-api-key": key,
              "anthropic-version": "2023-06-01",
              "anthropic-dangerous-direct-browser-access": "true",
            }
          : connection.protocol === "gemini"
            ? { "x-goog-api-key": key }
            : key
              ? { Authorization: `Bearer ${key}` }
              : {}),
      },
      body: JSON.stringify(
        connection.protocol === "gemini"
          ? {
              contents: history.map((message) => ({
                role: message.role === "assistant" ? "model" : "user",
                parts: [{ text: message.content }],
              })),
              generationConfig: { maxOutputTokens: 4096, candidateCount: 1 },
            }
          : {
              model,
              messages: history,
              stream: false,
              ...(connection.protocol === "ollama"
                ? { options: { num_predict: 4096 } }
                : { max_tokens: 4096 }),
            },
      ),
    });
    if (!response.ok) throw new Error("接口未成功响应，请检查模型、额度与密钥");
    const reader = response.body?.getReader();
    if (!reader) throw new Error("接口返回为空");
    const chunks: Uint8Array[] = [];
    let size = 0;
    try {
      while (true) {
        const part = await reader.read();
        if (part.done) break;
        size += part.value.byteLength;
        if (size > 256 * 1024) throw new Error("响应过大");
        chunks.push(part.value);
      }
    } finally {
      await reader.cancel().catch(() => {});
      reader.releaseLock();
    }
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) {
      bytes.set(chunk, offset);
      offset += chunk.byteLength;
    }
    const data: unknown = JSON.parse(new TextDecoder().decode(bytes));
    if (connection.protocol === "gemini") {
      const parsed = z
        .object({
          promptFeedback: z.object({ blockReason: z.never().optional() }).optional(),
          candidates: z
            .array(
              z.object({
                finishReason: z.literal("STOP"),
                content: z.object({
                  role: z.literal("model"),
                  parts: z
                    .array(
                      z
                        .object({
                          text: z.string().max(20000),
                          thought: z.boolean().optional(),
                          thoughtSignature: z.string().optional(),
                        })
                        .strict(),
                    )
                    .min(1)
                    .max(100),
                }),
              }),
            )
            .length(1),
        })
        .parse(data);
      return z
        .string()
        .trim()
        .min(1)
        .max(20000)
        .parse(
          parsed.candidates[0]!.content.parts.filter((part) => !part.thought)
            .map((part) => part.text)
            .join(""),
        );
    }
    if (connection.protocol === "anthropic") {
      const envelope = z
        .object({
          type: z.literal("message"),
          role: z.literal("assistant"),
          stop_reason: z.literal("end_turn"),
          content: z
            .array(z.object({ type: z.literal("text"), text: z.string().max(20000) }))
            .min(1)
            .max(100),
        })
        .parse(data);
      return z
        .string()
        .trim()
        .min(1)
        .max(20000)
        .parse(envelope.content.map((block) => block.text).join("\n"));
    }
    if (connection.protocol === "ollama") {
      return z
        .object({
          done: z.literal(true),
          done_reason: z.literal("stop"),
          message: z.object({
            role: z.literal("assistant"),
            content: z.string().trim().min(1).max(20000),
          }),
        })
        .parse(data).message.content;
    }
    const parsed = z
      .object({
        choices: z
          .array(
            z.object({
              message: z.object({ content: z.string().trim().min(1).max(20000) }),
              finish_reason: z.literal("stop"),
            }),
          )
          .length(1),
      })
      .parse(data);
    return parsed.choices[0]!.message.content;
  } catch {
    // Provider errors may echo credentials or user content; never display raw errors.
    throw new Error(
      signal.aborted
        ? "请求已停止或超时，未自动重试。"
        : "连接或响应失败。请检查接口、模型、额度及 CORS 跨域配置；未使用平台中转，也未自动重试。",
    );
  }
}
