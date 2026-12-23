// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

// @vitest-environment node
import { describe, expect, it, vi } from "vitest";
import { fingerprintGeneration, PostgresCloudQuota, runCloudGeneration } from "./cloud-quota";
const input = {
  scopeId: "verified-account",
  requestId: "f41b279b-5d12-4b80-a7f0-6a856f3d6fbb",
  fingerprint: "a".repeat(64),
};
function clientWith(previous: Record<string, unknown>[] = [], running = false, debit = true) {
  const query = vi.fn(async (sql: string) => ({
    rows: sql.startsWith('SELECT "fingerprint"')
      ? previous
      : sql.startsWith("SELECT 1")
        ? running
          ? [{}]
          : []
        : sql.includes("RETURNING")
          ? debit
            ? [{ attempts: 1 }]
            : []
          : [],
    rowCount: 1,
  }));
  const release = vi.fn();
  return { query, release };
}
describe("shared cloud quota SQL contract", () => {
  it("locks, charges and reserves inside one transaction", async () => {
    const client = clientWith();
    const quota = new PostgresCloudQuota(async () => client);
    expect(await quota.reserve(input)).toBe("reserved");
    const sql = client.query.mock.calls.map(([text]) => text);
    expect(sql[0]).toBe("BEGIN");
    expect(sql[1]).toContain("pg_advisory_xact_lock");
    expect(sql.at(-1)).toBe("COMMIT");
    expect(sql.findIndex((text) => text.includes("RETURNING"))).toBeLessThan(
      sql.findIndex((text) => text.startsWith('INSERT INTO "ai_generation_requests"')),
    );
    expect(client.release).toHaveBeenCalledOnce();
  });
  it.each(["running", "completed", "failed"])(
    "does not charge or regenerate a duplicate %s request",
    async (state) => {
      const client = clientWith([{ fingerprint: input.fingerprint, state }]);
      expect(await new PostgresCloudQuota(async () => client).reserve(input)).toBe(
        state === "running" ? "busy" : state,
      );
      expect(client.query.mock.calls.some(([sql]) => sql.startsWith("INSERT"))).toBe(false);
    },
  );
  it("rejects reused request ids with different input fingerprints", async () => {
    const client = clientWith([{ fingerprint: "b".repeat(64), state: "completed" }]);
    expect(await new PostgresCloudQuota(async () => client).reserve(input)).toBe("conflict");
  });
  it("rejects concurrent requests without charging", async () => {
    const client = clientWith([], true);
    expect(await new PostgresCloudQuota(async () => client).reserve(input)).toBe("busy");
    expect(client.query.mock.calls.some(([sql]) => sql.startsWith("INSERT"))).toBe(false);
  });
  it("does not create a request when the daily limit is exhausted", async () => {
    const client = clientWith([], false, false);
    expect(await new PostgresCloudQuota(async () => client).reserve(input)).toBe("quota-exceeded");
    expect(
      client.query.mock.calls.some(([sql]) =>
        sql.startsWith('INSERT INTO "ai_generation_requests"'),
      ),
    ).toBe(false);
  });
  it("rolls back and releases on database errors", async () => {
    const client = clientWith();
    client.query.mockRejectedValueOnce(new Error("secret connection data"));
    await expect(new PostgresCloudQuota(async () => client).reserve(input)).rejects.toThrow(
      "配额不可用",
    );
    expect(client.query).toHaveBeenCalledWith("ROLLBACK");
    expect(client.release).toHaveBeenCalledOnce();
  });
});
describe("cloud generation gate", () => {
  it("never invokes a model on duplicate or denied requests", async () => {
    const generate = vi.fn();
    const quota = { reserve: vi.fn().mockResolvedValue("completed"), finish: vi.fn() };
    await expect(runCloudGeneration(quota, input, generate)).rejects.toThrow("completed");
    expect(generate).not.toHaveBeenCalled();
  });
  it("records failure without retrying or refunding the attempt", async () => {
    const quota = {
      reserve: vi.fn().mockResolvedValue("reserved"),
      finish: vi.fn().mockResolvedValue(undefined),
    };
    const generate = vi.fn().mockRejectedValue(new Error("provider secret"));
    await expect(runCloudGeneration(quota, input, generate)).rejects.toThrow("未自动重试");
    expect(quota.finish).toHaveBeenCalledWith(input, "failed");
    expect(generate).toHaveBeenCalledOnce();
  });
  it("preserves successful content if receipt persistence fails", async () => {
    const quota = {
      reserve: vi.fn().mockResolvedValue("reserved"),
      finish: vi.fn().mockRejectedValue(new Error("db offline")),
    };
    await expect(runCloudGeneration(quota, input, async () => "draft")).resolves.toBe("draft");
    expect(quota.finish).toHaveBeenCalledWith(input, "completed");
  });
  it("uses keyed fingerprints without persisting material", () => {
    const request = {
      kind: "flashcards",
      material: "private material",
      language: "中文",
      level: "beginner",
      count: 1,
      consentToSend: true,
    };
    const selection = { providerId: "anthropic", modelId: "configured-model" };
    const hash = fingerprintGeneration("s".repeat(32), selection, request);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(fingerprintGeneration("t".repeat(32), selection, request)).not.toBe(hash);
    expect(fingerprintGeneration("s".repeat(32), selection, { ...request, count: 2 })).not.toBe(
      hash,
    );
  });
});
