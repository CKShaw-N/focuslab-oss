// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it, vi } from "vitest";
import { chatEndpoint, sendDirectChat } from "./direct-chat";
const connection = {
  endpoint: "https://gemini.example",
  protocol: "gemini" as const,
  model: "models/gemini-test",
  key: "private-key",
};
const history = [
  { role: "user" as const, content: "hello" },
  { role: "assistant" as const, content: "hi" },
  { role: "user" as const, content: "continue" },
];
function reply(parts: unknown[], finishReason = "STOP") {
  return { candidates: [{ finishReason, content: { role: "model", parts } }] };
}
describe("Gemini direct chat", () => {
  it("normalizes version bases and refuses query credentials and foreign endpoints", () => {
    expect(chatEndpoint(connection.endpoint, "https:", "gemini")).toBe(
      "https://gemini.example/v1beta",
    );
    expect(chatEndpoint("https://gemini.example/v1/", "https:", "gemini")).toBe(
      "https://gemini.example/v1",
    );
    for (const path of [
      "/api/chat",
      "/v1/messages",
      "/v1/models/x:generateContent",
      "/v1beta?key=private",
    ])
      expect(() => chatEndpoint(`https://gemini.example${path}`, "https:", "gemini")).toThrow();
  });
  it("maps conversation roles, puts the key only in its header, and excludes thought text", async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValue(
        new Response(
          JSON.stringify(
            reply([{ text: "internal", thought: true }, { text: "hello " }, { text: "world" }]),
          ),
        ),
      );
    expect(await sendDirectChat(connection, history, new AbortController().signal, request)).toBe(
      "hello world",
    );
    const [url, options] = request.mock.calls[0]!;
    expect(url).toBe("https://gemini.example/v1beta/models/gemini-test:generateContent");
    expect(options!.headers).toEqual({
      "Content-Type": "application/json",
      "x-goog-api-key": "private-key",
    });
    expect(JSON.parse(String(options!.body))).toEqual({
      contents: [
        { role: "user", parts: [{ text: "hello" }] },
        { role: "model", parts: [{ text: "hi" }] },
        { role: "user", parts: [{ text: "continue" }] },
      ],
      generationConfig: { maxOutputTokens: 4096, candidateCount: 1 },
    });
    expect(String(options!.body)).not.toContain("private-key");
  });
  it("rejects invalid models and missing keys before sending", async () => {
    const request = vi.fn<typeof fetch>();
    for (const invalid of [
      { ...connection, model: "../../x?key=secret" },
      { ...connection, key: "" },
    ])
      await expect(
        sendDirectChat(invalid, history, new AbortController().signal, request),
      ).rejects.toThrow();
    expect(request).not.toHaveBeenCalled();
  });
  it("rejects blocked, truncated, tool and thought-only responses", async () => {
    for (const data of [
      reply([{ text: "partial" }], "MAX_TOKENS"),
      { ...reply([{ text: "blocked" }]), promptFeedback: { blockReason: "SAFETY" } },
      reply([{ functionCall: { name: "tool" } }]),
      reply([{ text: "thought", thought: true }]),
      reply([{ text: "x".repeat(12000) }, { text: "x".repeat(12000) }]),
    ]) {
      const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(data)));
      await expect(
        sendDirectChat(connection, history, new AbortController().signal, request),
      ).rejects.toThrow("响应失败");
      expect(request).toHaveBeenCalledOnce();
    }
  });
});
