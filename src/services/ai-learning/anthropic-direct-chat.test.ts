// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it, vi } from "vitest";
import { chatEndpoint, sendDirectChat } from "./direct-chat";

const connection = {
  endpoint: "https://claude.example",
  model: "chosen-model",
  key: "private-test-key",
  protocol: "anthropic" as const,
};
const messages = [{ role: "user" as const, content: "Help me learn" }];
const reply = {
  type: "message",
  role: "assistant",
  stop_reason: "end_turn",
  content: [
    { type: "text", text: "First" },
    { type: "text", text: "Second" },
  ],
};
describe("native browser Claude", () => {
  it("accepts root, version and full endpoint paths without duplication", () => {
    for (const suffix of ["", "/v1", "/v1/messages/"])
      expect(chatEndpoint(`https://claude.example${suffix}`, "https:", "anthropic")).toBe(
        "https://claude.example/v1/messages",
      );
    expect(chatEndpoint("https://proxy.example/team/v1", "https:", "anthropic")).toBe(
      "https://proxy.example/team/v1/messages",
    );
    for (const suffix of ["/api/chat", "/chat/completions"])
      expect(() =>
        chatEndpoint(`https://claude.example${suffix}`, "https:", "anthropic"),
      ).toThrow();
    for (const protocol of ["compatible", "ollama"] as const)
      expect(() =>
        chatEndpoint("https://claude.example/v1/messages", "https:", protocol),
      ).toThrow();
  });
  it("uses Claude headers and combines text blocks within the shared size limit", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(new Response(JSON.stringify(reply)));
    expect(await sendDirectChat(connection, messages, new AbortController().signal, request)).toBe(
      "First\nSecond",
    );
    expect(request).toHaveBeenCalledOnce();
    const [url, options] = request.mock.calls[0]!;
    expect(url).toBe("https://claude.example/v1/messages");
    expect(options).toMatchObject({
      credentials: "omit",
      redirect: "error",
      cache: "no-store",
      referrerPolicy: "no-referrer",
    });
    expect(options!.headers).toEqual({
      "Content-Type": "application/json",
      "x-api-key": "private-test-key",
      "anthropic-version": "2023-06-01",
      "anthropic-dangerous-direct-browser-access": "true",
    });
    expect(JSON.parse(String(options!.body))).toEqual({
      model: "chosen-model",
      messages,
      stream: false,
      max_tokens: 4096,
    });
  });
  it("rejects missing credentials before network access", async () => {
    const request = vi.fn<typeof fetch>();
    await expect(
      sendDirectChat({ ...connection, key: " " }, messages, new AbortController().signal, request),
    ).rejects.toThrow("API Key");
    expect(request).not.toHaveBeenCalled();
  });
  it("rejects truncated, tool, empty and excessive combined output", async () => {
    for (const response of [
      { ...reply, stop_reason: "max_tokens" },
      { ...reply, stop_reason: "tool_use" },
      { ...reply, content: [{ type: "tool_use", id: "test" }] },
      { ...reply, content: [{ type: "text", text: " " }] },
      {
        ...reply,
        content: [
          { type: "text", text: "x".repeat(12000) },
          { type: "text", text: "x".repeat(12000) },
        ],
      },
    ]) {
      const request = vi
        .fn<typeof fetch>()
        .mockResolvedValue(new Response(JSON.stringify(response)));
      await expect(
        sendDirectChat(connection, messages, new AbortController().signal, request),
      ).rejects.toThrow("响应失败");
      expect(request).toHaveBeenCalledOnce();
    }
  });
  it("does not expose upstream error bodies or automatically retry", async () => {
    const request = vi
      .fn<typeof fetch>()
      .mockResolvedValue(new Response("private-test-key", { status: 401 }));
    let error: unknown;
    try {
      await sendDirectChat(connection, messages, new AbortController().signal, request);
    } catch (caught) {
      error = caught;
    }
    expect(String(error)).not.toContain("private-test-key");
    expect(String(error)).toContain("未自动重试");
    expect(request).toHaveBeenCalledOnce();
  });
});
