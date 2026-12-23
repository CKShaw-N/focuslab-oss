// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

// @vitest-environment node
import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  auth: vi.fn(),
  registry: vi.fn(),
  budget: vi.fn(),
  generate: vi.fn(),
}));
vi.mock("@/services/identity/portal-access", () => ({ canAccessPortalSession: mocks.auth }));
vi.mock("@/services/ai-learning/local-runtime", () => ({
  readLocalAiRegistry: mocks.registry,
  isLoopbackAppRequest: (request: Request) => new URL(request.url).hostname === "localhost",
}));
vi.mock("@/services/ai-learning/local-budget", () => ({ withLocalAiBudget: mocks.budget }));
import { GET, POST } from "./route";
const body = {
  selection: { providerId: "ollama", modelId: "test" },
  request: {
    kind: "flashcards",
    material: "hello",
    language: "中文",
    level: "beginner",
    count: 1,
    consentToSend: true,
  },
};
function request(value: unknown = body, origin = "http://localhost:3100") {
  return new Request("http://localhost:3100/api/ai-learning", {
    method: "POST",
    headers: { origin, "Content-Type": "application/json" },
    body: JSON.stringify(value),
  });
}
beforeEach(() => {
  vi.clearAllMocks();
  mocks.auth.mockResolvedValue(true);
  mocks.generate.mockResolvedValue({ content: { title: "test" } });
  mocks.registry.mockReturnValue({
    list: () => [{ id: "ollama", label: "Ollama", models: [{ id: "test", label: "test" }] }],
    generate: mocks.generate,
  });
  mocks.budget.mockImplementation((_path, action) => action());
});
describe("local AI endpoint", () => {
  it("rejects unauthenticated requests before reading configuration", async () => {
    mocks.auth.mockResolvedValue(false);
    expect((await POST(request())).status).toBe(403);
    expect((await GET(request())).status).toBe(403);
    expect(mocks.registry).not.toHaveBeenCalled();
  });
  it("rejects cross-origin requests without calling the model", async () => {
    expect((await POST(request(body, "https://example.com"))).status).toBe(403);
    expect(mocks.generate).not.toHaveBeenCalled();
  });
  it("does not pretend that an unconfigured model is available", async () => {
    mocks.registry.mockReturnValue(null);
    expect(await (await GET(request())).json()).toEqual({ models: [] });
    expect((await POST(request())).status).toBe(503);
  });
  it("rejects missing consent and oversized bodies before spending quota", async () => {
    expect(
      (await POST(request({ ...body, request: { ...body.request, consentToSend: false } }))).status,
    ).toBe(400);
    expect((await POST(request({ material: "x".repeat(33000) }))).status).toBe(413);
    expect(mocks.budget).not.toHaveBeenCalled();
  });
  it("uses the budget and returns only draft content", async () => {
    expect((await POST(request())).status).toBe(200);
    expect(mocks.budget).toHaveBeenCalledOnce();
    expect(mocks.generate).toHaveBeenCalledWith(body.selection, body.request);
  });
});
