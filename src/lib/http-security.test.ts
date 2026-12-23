// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { z } from "zod";

import { isTrustedMutationRequest, readValidatedJson, secureJson } from "./http-security";

const bodySchema = z.object({ name: z.string().min(1) }).strict();

function createRequest(
  body: string,
  headers: Record<string, string> = { "content-type": "application/json" },
): Request {
  return new Request("https://focuslab.example/api/resource", {
    body,
    headers,
    method: "PUT",
  });
}

describe("HTTP security helpers", () => {
  it("accepts same-origin validated JSON", async () => {
    const result = await readValidatedJson(
      createRequest(JSON.stringify({ name: "FocusLab" }), {
        "content-type": "application/json; charset=utf-8",
        origin: "https://focuslab.example",
        "sec-fetch-site": "same-origin",
      }),
      bodySchema,
      1_024,
    );

    expect(result).toEqual({ success: true, data: { name: "FocusLab" } });
  });

  it.each([
    ["cross-site fetch metadata", { "sec-fetch-site": "cross-site" }],
    ["cross-origin Origin", { origin: "https://attacker.example" }],
    ["malformed Origin", { origin: "not-a-url" }],
  ])("rejects %s", (_label, extraHeaders) => {
    const request = createRequest("{}", {
      "content-type": "application/json",
      ...extraHeaders,
    });

    expect(isTrustedMutationRequest(request)).toBe(false);
  });

  it("rejects unsupported content types and malformed JSON", async () => {
    await expect(
      readValidatedJson(
        createRequest("name=FocusLab", { "content-type": "text/plain" }),
        bodySchema,
        1_024,
      ),
    ).resolves.toMatchObject({ success: false, status: 415 });

    await expect(readValidatedJson(createRequest("{"), bodySchema, 1_024)).resolves.toMatchObject({
      success: false,
      status: 400,
    });
  });

  it("rejects declared and actual oversized request bodies", async () => {
    await expect(
      readValidatedJson(
        createRequest("{}", {
          "content-length": "2048",
          "content-type": "application/json",
        }),
        bodySchema,
        1_024,
      ),
    ).resolves.toMatchObject({ success: false, status: 413 });

    await expect(
      readValidatedJson(
        createRequest(JSON.stringify({ name: "x".repeat(2_000) })),
        bodySchema,
        1_024,
      ),
    ).resolves.toMatchObject({ success: false, status: 413 });
  });

  it("adds no-store and nosniff response headers", () => {
    const response = secureJson({ ok: true });

    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(response.headers.get("x-content-type-options")).toBe("nosniff");
  });
});
