ALTER TABLE "operation_logs"
  ADD COLUMN "acknowledgedAt" TIMESTAMPTZ(3);

UPDATE "operation_logs"
SET "acknowledgedAt" = "occurredAt"
WHERE "acknowledgedAt" IS NULL;

CREATE INDEX "operation_logs_actorUserId_occurredAt_idx"
  ON "operation_logs"("actorUserId", "occurredAt" DESC);

CREATE INDEX "operation_logs_actorUserId_acknowledgedAt_occurredAt_idx"
  ON "operation_logs"("actorUserId", "acknowledgedAt", "occurredAt" DESC);
