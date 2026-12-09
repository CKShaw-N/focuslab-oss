-- Phase 19 adds an application-owned device-session registry. Raw session
-- credentials and original IP addresses are intentionally never persisted.
CREATE TYPE "GuardianSessionRevocationReason" AS ENUM ('LOGOUT', 'REMOTE', 'SECURITY');

CREATE TABLE "guardian_device_sessions" (
    "id" UUID NOT NULL,
    "userId" UUID NOT NULL,
    "tokenHash" CHAR(64) NOT NULL,
    "deviceLabel" VARCHAR(120) NOT NULL,
    "clientFingerprint" CHAR(64) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "lastSeenAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,
    "revokedAt" TIMESTAMPTZ(3),
    "revocationReason" "GuardianSessionRevocationReason",

    CONSTRAINT "guardian_device_sessions_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "guardian_device_sessions_expiry_check" CHECK ("expiresAt" > "createdAt"),
    CONSTRAINT "guardian_device_sessions_revocation_check" CHECK (
      ("revokedAt" IS NULL AND "revocationReason" IS NULL)
      OR ("revokedAt" IS NOT NULL AND "revocationReason" IS NOT NULL)
    )
);

CREATE UNIQUE INDEX "guardian_device_sessions_tokenHash_key"
  ON "guardian_device_sessions"("tokenHash");

CREATE INDEX "guardian_device_sessions_userId_createdAt_idx"
  ON "guardian_device_sessions"("userId", "createdAt" DESC);

CREATE INDEX "guardian_device_sessions_userId_revokedAt_expiresAt_idx"
  ON "guardian_device_sessions"("userId", "revokedAt", "expiresAt");

ALTER TABLE "guardian_device_sessions"
  ADD CONSTRAINT "guardian_device_sessions_userId_fkey"
  FOREIGN KEY ("userId") REFERENCES "users"("id")
  ON DELETE RESTRICT ON UPDATE CASCADE;
