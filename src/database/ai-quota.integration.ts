// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { randomUUID } from "node:crypto";
import { readFile } from "node:fs/promises";
import { Pool } from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PostgresCloudQuota } from "@/services/ai-learning/cloud-quota";
import { validateAiTestDatabaseUrl } from "./ai-test-target";

describe("AI quota isolated PostgreSQL acceptance", () => {
  const schema = `ai_test_${randomUUID().replaceAll("-", "")}`;
  let admin: Pool | undefined;
  let pool: Pool | undefined;
  let created = false;
  let quota: PostgresCloudQuota;
  const request = (scopeId = randomUUID()) => ({
    scopeId,
    requestId: randomUUID(),
    fingerprint: "a".repeat(64),
  });
  beforeAll(async () => {
    const connectionString = validateAiTestDatabaseUrl(process.env.AI_TEST_DATABASE_URL);
    admin = new Pool({ connectionString, max: 1, connectionTimeoutMillis: 5000 });
    if (!/^ai_test_[a-f0-9]{32}$/.test(schema)) throw new Error("Invalid isolated schema");
    await admin.query(`CREATE SCHEMA "${schema}"`);
    created = true;
    pool = new Pool({
      connectionString,
      max: 8,
      connectionTimeoutMillis: 5000,
      options: `-c search_path=${schema} -c statement_timeout=10000`,
    });
    const migration = await readFile(
      new URL(
        "../../prisma/migrations/20260928000100_ai_generation_budget/migration.sql",
        import.meta.url,
      ),
      "utf8",
    );
    await pool.query(migration);
    quota = new PostgresCloudQuota(async () => pool!.connect(), 2);
  });
  afterAll(async () => {
    await pool?.end();
    try {
      if (created && admin && /^ai_test_[a-f0-9]{32}$/.test(schema))
        await admin.query(`DROP SCHEMA "${schema}" CASCADE`);
    } finally {
      await admin?.end();
    }
  });
  it("admits exactly one of concurrent identical requests", async () => {
    const value = request();
    const results = await Promise.all(Array.from({ length: 8 }, () => quota.reserve(value)));
    expect(results.filter((result) => result === "reserved")).toHaveLength(1);
    expect(results.filter((result) => result === "busy")).toHaveLength(7);
    const counters = await pool!.query(
      'SELECT "attempts" FROM "ai_generation_daily_budgets" WHERE "scopeId"=$1',
      [value.scopeId],
    );
    expect(counters.rows[0].attempts).toBe(1);
    await quota.finish(value, "completed");
    expect(await quota.reserve(value)).toBe("completed");
  });
  it("serializes different requests from the same account", async () => {
    const scope = randomUUID();
    const results = await Promise.all(
      Array.from({ length: 8 }, () => quota.reserve(request(scope))),
    );
    expect(results.filter((result) => result === "reserved")).toHaveLength(1);
    expect(results.filter((result) => result === "busy")).toHaveLength(7);
  });
  it("persists the daily cap including failed generations", async () => {
    const scope = randomUUID();
    for (let index = 0; index < 2; index++) {
      const value = request(scope);
      expect(await quota.reserve(value)).toBe("reserved");
      await quota.finish(value, "failed");
    }
    const restarted = new PostgresCloudQuota(async () => pool!.connect(), 2);
    expect(await restarted.reserve(request(scope))).toBe("quota-exceeded");
  });
  it("isolates accounts and detects changed input on duplicate ids", async () => {
    const first = request();
    const second = request();
    expect(await Promise.all([quota.reserve(first), quota.reserve(second)])).toEqual([
      "reserved",
      "reserved",
    ]);
    expect(await quota.reserve({ ...first, fingerprint: "b".repeat(64) })).toBe("conflict");
  });
  it("rolls back the debit if request insertion fails", async () => {
    const value = request();
    const broken = new PostgresCloudQuota(async () => {
      const client = await pool!.connect();
      return {
        release: () => client.release(),
        query: async (sql, values) => {
          if (sql.startsWith('INSERT INTO "ai_generation_requests"'))
            throw new Error("simulated write failure");
          return client.query(sql, values);
        },
      };
    });
    await expect(broken.reserve(value)).rejects.toThrow();
    const counters = await pool!.query(
      'SELECT * FROM "ai_generation_daily_budgets" WHERE "scopeId"=$1',
      [value.scopeId],
    );
    expect(counters.rows).toHaveLength(0);
    expect(await quota.reserve(value)).toBe("reserved");
  });
});
