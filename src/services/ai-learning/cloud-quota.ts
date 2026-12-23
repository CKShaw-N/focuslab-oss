// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { createHmac } from "node:crypto";
import { z } from "zod";
import { generationRequestSchema } from "@/modules/ai-learning/contracts";
import { providerSelectionSchema } from "@/modules/ai-learning/providers";

const reservationSchema = z
  .object({
    scopeId: z.string().min(1).max(128),
    requestId: z.string().uuid(),
    fingerprint: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();
export type CloudReservation = z.infer<typeof reservationSchema>;
export type ReservationResult =
  "reserved" | "busy" | "completed" | "failed" | "conflict" | "quota-exceeded";
export interface QuotaConnection {
  query(
    sql: string,
    values?: unknown[],
  ): Promise<{ rows: Record<string, unknown>[]; rowCount: number | null }>;
  release(): void;
}

/** Key comes from server configuration; scopeId must come from verified identity, never a body. */
export function fingerprintGeneration(
  secret: string,
  selection: unknown,
  request: unknown,
): string {
  if (secret.length < 32) throw new Error("AI 请求指纹密钥至少需要 32 个字符");
  return createHmac("sha256", secret)
    .update(
      JSON.stringify({
        selection: providerSelectionSchema.parse(selection),
        request: generationRequestSchema.parse(request),
      }),
    )
    .digest("hex");
}

/** Shared PostgreSQL state, no prompt, credentials or generated content persisted. */
export class PostgresCloudQuota {
  constructor(
    private readonly connect: () => Promise<QuotaConnection>,
    private readonly dailyLimit = 20,
  ) {
    z.number().int().min(1).max(1000).parse(dailyLimit);
  }

  async reserve(input: CloudReservation): Promise<ReservationResult> {
    const value = reservationSchema.parse(input);
    const client = await this.connect();
    try {
      await client.query("BEGIN");
      // All instances serialize reservation decisions for this verified account.
      await client.query("SELECT pg_advisory_xact_lock(hashtextextended($1, 0))", [
        `focuslab:ai:${value.scopeId}`,
      ]);
      const previous = await client.query(
        'SELECT "fingerprint", "state" FROM "ai_generation_requests" WHERE "scopeId" = $1 AND "requestId" = $2',
        [value.scopeId, value.requestId],
      );
      let result: ReservationResult;
      if (previous.rows.length) {
        const row = z
          .object({ fingerprint: z.string(), state: z.enum(["running", "completed", "failed"]) })
          .parse(previous.rows[0]);
        result =
          row.fingerprint !== value.fingerprint
            ? "conflict"
            : row.state === "running"
              ? "busy"
              : row.state;
      } else {
        const running = await client.query(
          'SELECT 1 FROM "ai_generation_requests" WHERE "scopeId" = $1 AND "state" = \'running\' LIMIT 1',
          [value.scopeId],
        );
        if (running.rows.length) result = "busy";
        else {
          const debit = await client.query(
            `INSERT INTO "ai_generation_daily_budgets" ("scopeId", "day", "attempts")
            VALUES ($1, (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date, 1)
            ON CONFLICT ("scopeId", "day") DO UPDATE SET "attempts" = "ai_generation_daily_budgets"."attempts" + 1
            WHERE "ai_generation_daily_budgets"."attempts" < $2 RETURNING "attempts"`,
            [value.scopeId, this.dailyLimit],
          );
          if (!debit.rows.length) result = "quota-exceeded";
          else {
            await client.query(
              'INSERT INTO "ai_generation_requests" ("scopeId", "requestId", "fingerprint", "state") VALUES ($1, $2, $3, \'running\')',
              [value.scopeId, value.requestId, value.fingerprint],
            );
            result = "reserved";
          }
        }
      }
      await client.query("COMMIT");
      return result;
    } catch {
      await client.query("ROLLBACK").catch(() => undefined);
      throw new Error("云端调用配额不可用，未授权模型请求");
    } finally {
      client.release();
    }
  }

  async finish(input: CloudReservation, state: "completed" | "failed"): Promise<void> {
    const value = reservationSchema.parse(input);
    z.enum(["completed", "failed"]).parse(state);
    const client = await this.connect();
    try {
      await client.query(
        'UPDATE "ai_generation_requests" SET "state" = $4, "finishedAt" = CURRENT_TIMESTAMP WHERE "scopeId" = $1 AND "requestId" = $2 AND "fingerprint" = $3 AND "state" = \'running\'',
        [value.scopeId, value.requestId, value.fingerprint, state],
      );
    } finally {
      client.release();
    }
  }
}

/** No automatic retry. An uncertain crash remains running until an operator investigates. */
export async function runCloudGeneration<T>(
  quota: Pick<PostgresCloudQuota, "reserve" | "finish">,
  input: CloudReservation,
  generate: () => Promise<T>,
): Promise<T> {
  const reservation = await quota.reserve(input);
  if (reservation !== "reserved") throw new Error(`AI 请求未执行：${reservation}`);
  let output: T;
  try {
    output = await generate();
  } catch {
    await quota.finish(input, "failed").catch(() => undefined);
    throw new Error("云端生成失败，未自动重试");
  }
  // A completion-record error must not cause a second model call or discard a valid draft.
  await quota.finish(input, "completed").catch(() => undefined);
  return output;
}
