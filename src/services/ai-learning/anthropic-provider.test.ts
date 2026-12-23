// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createAnthropicRegistration } from "./anthropic-provider";
import { createProviderRegistry } from "@/modules/ai-learning/providers";
const input = {
  kind: "flashcards" as const,
  material: "问候",
  language: "中文",
  level: "beginner" as const,
  count: 1,
  consentToSend: true as const,
};
const output = {
  kind: "flashcards",
  title: "问候",
  items: [{ frontText: "你好", backText: "hello", mnemonicHint: "" }],
};
const config = { apiKey: "test-secret-not-a-real-key", models: ["configured-model"] };
const envelope = {
  type: "message",
  role: "assistant",
  stop_reason: "end_turn",
  content: [{ type: "text", text: JSON.stringify(output) }],
};
function setup(response: Response) {
  const transport = vi.fn<typeof fetch>().mockResolvedValue(response);
  const entry = createAnthropicRegistration(config, transport);
  const registry = createProviderRegistry("cloud-server", [entry]);
  return {
    transport,
    entry,
    registry,
    generate: () =>
      registry.generate({ providerId: "anthropic", modelId: "configured-model" }, input),
  };
}
describe("Anthropic learning adapter", () => {
  it("uses the official structured-output endpoint and keeps credentials out of metadata", async () => {
    const { transport, registry, generate } = setup(Response.json(envelope));
    expect(await generate()).toMatchObject({ status: "unreviewed", content: output });
    const [url, init] = transport.mock.calls[0]!;
    expect(url).toBe("https://api.anthropic.com/v1/messages");
    expect(init).toMatchObject({
      redirect: "error",
      credentials: "omit",
      headers: { "x-api-key": config.apiKey, "anthropic-version": "2023-06-01" },
    });
    const body = JSON.parse(init!.body as string);
    expect(body.output_config.format.type).toBe("json_schema");
    expect(body.max_tokens).toBe(4096);
    expect(JSON.stringify(body.output_config)).not.toContain("maxLength");
    expect(JSON.stringify(registry.list())).not.toContain(config.apiKey);
    expect(transport).toHaveBeenCalledOnce();
  });
  it.each(["max_tokens", "refusal", "tool_use"])(
    "rejects stop reason %s without retry",
    async (stop_reason) => {
      const { transport, generate } = setup(Response.json({ ...envelope, stop_reason }));
      await expect(generate()).rejects.toMatchObject({ code: "invalid-output" });
      expect(transport).toHaveBeenCalledOnce();
    },
  );
  it("rejects unexpected content blocks", async () => {
    await expect(
      setup(Response.json({ ...envelope, content: [{ type: "tool_use", id: "x" }] })).generate(),
    ).rejects.toMatchObject({ code: "invalid-output" });
  });
  it("still enforces local content limits", async () => {
    await expect(
      setup(
        Response.json({
          ...envelope,
          content: [{ type: "text", text: JSON.stringify({ ...output, title: "x".repeat(81) }) }],
        }),
      ).generate(),
    ).rejects.toMatchObject({ code: "invalid-output" });
  });
  it("sanitizes provider failures", async () => {
    const { transport, generate } = setup(new Response("secret", { status: 429 }));
    await expect(generate()).rejects.toMatchObject({ code: "unavailable" });
    expect(transport).toHaveBeenCalledOnce();
  });
  it("rejects oversized output while reading", async () => {
    const cancel = vi.fn();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(256 * 1024 + 1));
      },
      cancel,
    });
    await expect(setup(new Response(stream)).generate()).rejects.toMatchObject({
      code: "invalid-output",
    });
    expect(cancel).toHaveBeenCalledOnce();
  });
  it("rejects unknown models, browser-provided endpoints and invalid credentials", () => {
    expect(() =>
      createAnthropicRegistration({ ...config, endpoint: "https://example.com" }),
    ).toThrow();
    expect(() => createAnthropicRegistration({ ...config, apiKey: "key\r\nx: bad" })).toThrow();
    expect(() => createAnthropicRegistration(config).create("other")).toThrow();
  });
  it("honors cancellation before any request", async () => {
    const { entry, transport } = setup(Response.json(envelope));
    const controller = new AbortController();
    controller.abort();
    await expect(
      entry.create("configured-model").generate(input, controller.signal),
    ).rejects.toThrow();
    expect(transport).not.toHaveBeenCalled();
  });
});
