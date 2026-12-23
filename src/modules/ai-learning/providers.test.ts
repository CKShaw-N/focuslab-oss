// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, it, vi } from "vitest";
import { createProviderRegistry, type ProviderRegistration } from "./providers";
import { validateModelEndpoint } from "./endpoint-policy";

const input = {
  kind: "flashcards",
  material: "学习材料",
  language: "中文",
  level: "beginner",
  count: 1,
  consentToSend: true,
};
function registration(location: "cloud" | "local" = "cloud"): ProviderRegistration {
  return {
    descriptor: {
      id: "demo",
      label: "测试服务",
      location,
      models: [
        {
          id: "demo-model",
          label: "测试模型",
          kinds: ["flashcards"],
          output: "text",
          maxItems: 2,
          maxMaterialCharacters: 100,
        },
      ],
    },
    create: vi.fn(() => ({
      generate: vi
        .fn()
        .mockResolvedValue(
          JSON.stringify({
            kind: "flashcards",
            title: "卡片",
            items: [{ frontText: "问题", backText: "答案", mnemonicHint: "" }],
          }),
        ),
    })),
  };
}
const selection = { providerId: "demo", modelId: "demo-model" };
it("dispatches an explicitly selected model through output validation", async () => {
  const entry = registration();
  const result = await createProviderRegistry("cloud-server", [entry]).generate(selection, input);
  expect(result.status).toBe("unreviewed");
  expect(entry.create).toHaveBeenCalledExactlyOnceWith("demo-model");
});
it("rejects duplicate registrations and cloud/local mixing", () => {
  expect(() => createProviderRegistry("cloud-server", [registration(), registration()])).toThrow();
  expect(() => createProviderRegistry("cloud-server", [registration("local")])).toThrow();
  expect(createProviderRegistry("local-host", [registration("local")]).list()).toHaveLength(1);
  const entry = registration();
  entry.descriptor.models.push(entry.descriptor.models[0]!);
  expect(() => createProviderRegistry("cloud-server", [entry])).toThrow();
});
it("does not expose factories and isolates metadata from mutations", () => {
  const entry = registration();
  const registry = createProviderRegistry("cloud-server", [entry]);
  entry.descriptor.label = "changed";
  const publicList = registry.list();
  publicList[0]!.models[0]!.maxItems = 10;
  expect(registry.list()[0]?.label).toBe("测试服务");
  expect(registry.list()[0]?.models[0]?.maxItems).toBe(2);
  expect(JSON.stringify(registry.list())).not.toContain("create");
});
it.each([
  { providerId: "missing", modelId: "demo-model" },
  { ...selection, modelId: "missing" },
  { ...selection, endpoint: "http://localhost" },
])("rejects unconfigured selection without calling adapters", async (choice) => {
  const entry = registration();
  await expect(
    createProviderRegistry("cloud-server", [entry]).generate(choice, input),
  ).rejects.toThrow();
  expect(entry.create).not.toHaveBeenCalled();
});
it.each([
  { kind: "mnemonic" },
  { count: 3 },
  { material: "a".repeat(101) },
  { consentToSend: false },
])("enforces consent and capability limits before adapter creation", async (patch) => {
  const entry = registration();
  await expect(
    createProviderRegistry("cloud-server", [entry]).generate(selection, { ...input, ...patch }),
  ).rejects.toThrow();
  expect(entry.create).not.toHaveBeenCalled();
});
it("sanitizes factory errors without fallback", async () => {
  const entry = registration();
  entry.create = vi.fn(() => {
    throw new Error("private-key");
  });
  await expect(
    createProviderRegistry("cloud-server", [entry]).generate(selection, input),
  ).rejects.toThrow("AI 服务暂不可用");
  expect(entry.create).toHaveBeenCalledTimes(1);
});
it("requires trusted exact cloud origins and isolates loopback", () => {
  const approved = ["https://models.example.com"];
  expect(
    validateModelEndpoint("https://models.example.com/v1", "cloud", "cloud-server", approved),
  ).toBe("https://models.example.com/v1");
  for (const address of [
    "http://models.example.com",
    "https://models.example.com.evil.test",
    "https://user:pass@models.example.com",
    "https://models.example.com/?key=x",
    "http://127.0.0.1:11434",
  ]) {
    expect(() => validateModelEndpoint(address, "cloud", "cloud-server", approved)).toThrow();
  }
  expect(validateModelEndpoint("http://127.0.0.1:11434/v1", "local", "local-host", [])).toContain(
    "11434",
  );
  for (const address of ["http://192.168.1.1", "http://localhost.evil.test", "file:///tmp/model"]) {
    expect(() => validateModelEndpoint(address, "local", "local-host", [])).toThrow();
  }
  expect(() =>
    validateModelEndpoint("http://localhost:11434", "local", "cloud-server", []),
  ).toThrow();
});
