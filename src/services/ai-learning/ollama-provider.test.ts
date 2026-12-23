// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { createProviderRegistry } from "../../modules/ai-learning/providers";
import { createOllamaRegistration, MAX_OLLAMA_RESPONSE_BYTES } from "./ollama-provider";

const request = {
  kind: "flashcards" as const,
  material: "水",
  language: "中文",
  level: "beginner" as const,
  count: 1,
  consentToSend: true as const,
};
const content = {
  kind: "flashcards",
  title: "水",
  items: [{ frontText: "水的英文", backText: "water", mnemonicHint: "" }],
};
const config = { models: ["local-study:latest"] };
function setup(response: Response) {
  const transport = vi.fn<typeof fetch>().mockResolvedValue(response);
  const entry = createOllamaRegistration("local-host", config, transport);
  const registry = createProviderRegistry("local-host", [entry]);
  return {
    transport,
    entry,
    generate: () => registry.generate({ providerId: "ollama", modelId: config.models[0] }, request),
  };
}

describe("Ollama local adapter", () => {
  it("sends one schema-constrained request and returns an unreviewed draft", async () => {
    const { transport, generate } = setup(
      Response.json({ done: true, response: JSON.stringify(content) }),
    );
    expect(await generate()).toMatchObject({ status: "unreviewed", content });
    expect(transport).toHaveBeenCalledTimes(1);
    const [url, init] = transport.mock.calls[0]!;
    expect(url).toBe("http://127.0.0.1:11434/api/generate");
    expect(init).toMatchObject({
      method: "POST",
      redirect: "error",
      credentials: "omit",
      cache: "no-store",
    });
    const body = JSON.parse(init!.body as string);
    expect(body).toMatchObject({
      model: config.models[0],
      stream: false,
      format: { type: "object", additionalProperties: false },
    });
    expect(JSON.parse(body.prompt)).toMatchObject({ material: request.material, count: 1 });
  });
  it.each([
    "https://example.com",
    "http://192.168.1.2:11434",
    "http://localhost:11434/private",
    "http://user:pass@localhost:11434",
    "http://localhost:11434?key=x",
  ])("rejects unsafe endpoint %s", (endpoint) => {
    expect(() => createOllamaRegistration("local-host", { ...config, endpoint })).toThrow();
  });
  it("rejects cloud runtime and duplicate models", () => {
    expect(() => createOllamaRegistration("cloud-server", config)).toThrow();
    expect(() => createOllamaRegistration("local-host", { models: ["x", "x"] })).toThrow();
  });
  it("pins localhost and does not call an unconfigured model", async () => {
    const transport = vi
      .fn<typeof fetch>()
      .mockResolvedValue(Response.json({ done: true, response: "{}" }));
    const entry = createOllamaRegistration(
      "local-host",
      { ...config, endpoint: "http://localhost:11434" },
      transport,
    );
    expect(() => entry.create("other")).toThrow();
    expect(transport).not.toHaveBeenCalled();
    await entry.create(config.models[0]!).generate(request, new AbortController().signal);
    expect(transport.mock.calls[0]![0]).toBe("http://127.0.0.1:11434/api/generate");
  });
  it.each([
    { done: false, response: "{}" },
    { done: true },
    { done: true, response: "{}", error: "secret" },
  ])("rejects invalid envelope %j", async (value) => {
    await expect(setup(Response.json(value)).generate()).rejects.toMatchObject({
      code: "invalid-output",
    });
  });
  it("rejects malformed model content", async () => {
    await expect(
      setup(Response.json({ done: true, response: "not json" })).generate(),
    ).rejects.toMatchObject({ code: "invalid-output" });
  });
  it("rejects oversized streams even without content-length and cancels them", async () => {
    const cancel = vi.fn();
    const stream = new ReadableStream<Uint8Array>({
      start(controller) {
        controller.enqueue(new Uint8Array(MAX_OLLAMA_RESPONSE_BYTES + 1));
      },
      cancel,
    });
    await expect(setup(new Response(stream)).generate()).rejects.toMatchObject({
      code: "invalid-output",
    });
    expect(cancel).toHaveBeenCalledOnce();
  });
  it("sanitizes HTTP failure without retry", async () => {
    const { transport, generate } = setup(new Response("secret material", { status: 500 }));
    await expect(generate()).rejects.toMatchObject({ code: "unavailable" });
    expect(transport).toHaveBeenCalledOnce();
  });
  it("does not send without consent or after abort", async () => {
    const { entry, transport } = setup(Response.json({}));
    const provider = entry.create(config.models[0]!);
    await expect(
      provider.generate(
        { ...request, consentToSend: false } as unknown as typeof request,
        new AbortController().signal,
      ),
    ).rejects.toThrow();
    const controller = new AbortController();
    controller.abort();
    await expect(provider.generate(request, controller.signal)).rejects.toThrow();
    expect(transport).not.toHaveBeenCalled();
  });
});
