// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it, vi } from "vitest";
import { chatEndpoint, sendDirectChat } from "./direct-chat";
const connection = { endpoint: "https://model.example/v1", model: "test-model", key: "test-key" };
const messages = [{ role: "user" as const, content: "Hello" }];
describe("direct browser chat", () => {
  it("normalizes native Ollama addresses and rejects protocol mismatches", () => {
    for (const suffix of ["", "/api", "/api/chat/"])
      expect(chatEndpoint(`http://localhost:11434${suffix}`, "http:", "ollama")).toBe(
        "http://localhost:11434/api/chat",
      );
    expect(() => chatEndpoint("http://localhost:11434", "https:", "ollama")).toThrow();
    expect(() => chatEndpoint("https://model.example/v1", "https:", "ollama")).toThrow();
    expect(() => chatEndpoint("https://model.example/api/chat")).toThrow();
  });
  it("uses native request and response fields and rejects incomplete Ollama output", async () => {
    const request = vi.fn<typeof fetch>();
    const native = {
      ...connection,
      endpoint: "http://localhost:11434",
      protocol: "ollama" as const,
      key: "",
    };
    request.mockResolvedValueOnce(
      new Response(
        JSON.stringify({
          done: true,
          done_reason: "stop",
          message: { role: "assistant", content: "你好" },
        }),
      ),
    );
    expect(
      await sendDirectChat(native, messages, new AbortController().signal, request, "http:"),
    ).toBe("你好");
    expect(request.mock.calls[0]![0]).toBe("http://localhost:11434/api/chat");
    expect(JSON.parse(String(request.mock.calls[0]![1]!.body))).toEqual({
      model: "test-model",
      messages,
      stream: false,
      options: { num_predict: 4096 },
    });
    expect(request.mock.calls[0]![1]!.headers).toEqual({ "Content-Type": "application/json" });
    for (const done_reason of ["length", "load"]) {
      request.mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            done: true,
            done_reason,
            message: { role: "assistant", content: "partial" },
          }),
        ),
      );
      await expect(
        sendDirectChat(native, messages, new AbortController().signal, request, "http:"),
      ).rejects.toThrow("响应失败");
    }
  });
  it("normalizes a base URL without duplicating the endpoint", () => {
    expect(chatEndpoint(connection.endpoint)).toBe("https://model.example/v1/chat/completions");
    expect(chatEndpoint("https://model.example/v1/chat/completions/")).toBe(
      "https://model.example/v1/chat/completions",
    );
  });
  it("rejects credentials, query keys and insecure remote URLs", () => {
    for (const input of [
      "https://user:key@host.test/v1",
      "https://host.test/v1?key=abc",
      "http://remote.test/v1",
      "file:///tmp/chat",
      "http://localhost:11434/v1",
    ])
      expect(() => chatEndpoint(input)).toThrow();
    expect(chatEndpoint("http://localhost:11434/v1", "http:")).toContain("localhost:11434");
  });
  it("sends only selected messages, omits cookies and blocks redirects", async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValue(
      new Response(
        JSON.stringify({
          choices: [{ message: { content: "Hello back" }, finish_reason: "stop" }],
        }),
      ),
    );
    expect(await sendDirectChat(connection, messages, new AbortController().signal, request)).toBe(
      "Hello back",
    );
    expect(request).toHaveBeenCalledOnce();
    expect(request.mock.calls[0]?.[0]).toBe("https://model.example/v1/chat/completions");
    const options = request.mock.calls[0]?.[1];
    expect(options).toMatchObject({
      credentials: "omit",
      redirect: "error",
      referrerPolicy: "no-referrer",
    });
    expect(String(options?.body)).not.toContain("test-key");
  });
  it("does not leak provider errors or retry", async () => {
    const request = vi.fn<typeof fetch>().mockRejectedValue(new Error("test-key private message"));
    await expect(
      sendDirectChat(connection, messages, new AbortController().signal, request),
    ).rejects.toThrow("未自动重试");
    expect(request).toHaveBeenCalledOnce();
  });
  it("rejects truncated and oversized replies", async () => {
    for (const response of [
      JSON.stringify({ choices: [{ message: { content: "partial" }, finish_reason: "length" }] }),
      "x".repeat(300000),
    ]) {
      await expect(
        sendDirectChat(
          connection,
          messages,
          new AbortController().signal,
          vi.fn<typeof fetch>().mockResolvedValue(new Response(response)),
        ),
      ).rejects.toThrow("响应失败");
    }
  });
  it("limits conversation size before network access", async () => {
    const request = vi.fn<typeof fetch>();
    await expect(
      sendDirectChat(
        connection,
        Array.from({ length: 41 }, () => messages[0]!),
        new AbortController().signal,
        request,
      ),
    ).rejects.toThrow();
    expect(request).not.toHaveBeenCalled();
  });
});
