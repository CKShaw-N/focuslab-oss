CREATE TYPE "GuardianSecurityEventSeverity" AS ENUM ('INFO', 'WARNING', 'CRITICAL');

ALTER TABLE "operation_logs"
  ADD COLUMN "archivedAt" TIMESTAMPTZ(3),
  ADD COLUMN "securitySeverity" "GuardianSecurityEventSeverity";

UPDATE "operation_logs"
SET "securitySeverity" = CASE
  WHEN "action" = 'guardian-device-session-created' THEN 'WARNING'::"GuardianSecurityEventSeverity"
  WHEN "action" = 'guardian-device-session-revoked'
    AND "metadata" ->> 'reason' = 'SECURITY' THEN 'CRITICAL'::"GuardianSecurityEventSeverity"
  ELSE 'INFO'::"GuardianSecurityEventSeverity"
END
WHERE "entityType" = 'guardian-device-session'
  AND "action" IN (
    'guardian-device-session-created',
    'guardian-device-renamed',
    'guardian-device-session-revoked'
  )
  AND "securitySeverity" IS NULL;

CREATE TABLE "guardian_security_notification_preferences" (
  "userId" UUID NOT NULL,
  "minimumSeverity" "GuardianSecurityEventSeverity" NOT NULL DEFAULT 'INFO',
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "guardian_security_notification_preferences_pkey" PRIMARY KEY ("userId")
);

ALTER TABLE "guardian_security_notification_preferences"
  ADD CONSTRAINT "guardian_security_notification_preferences_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

CREATE INDEX "operation_logs_actorUserId_archivedAt_securitySeverity_occurredAt_idx"
  ON "operation_logs"("actorUserId", "archivedAt", "securitySeverity", "occurredAt" DESC);
