CREATE TABLE "ai_generation_daily_budgets" (
  "scopeId" VARCHAR(128) NOT NULL,
  "day" DATE NOT NULL,
  "attempts" INTEGER NOT NULL DEFAULT 0 CHECK ("attempts" >= 0),
  PRIMARY KEY ("scopeId", "day")
);

CREATE TABLE "ai_generation_requests" (
  "scopeId" VARCHAR(128) NOT NULL,
  "requestId" UUID NOT NULL,
  "fingerprint" CHAR(64) NOT NULL,
  "state" VARCHAR(16) NOT NULL CHECK ("state" IN ('running', 'completed', 'failed')),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "finishedAt" TIMESTAMPTZ(3),
  PRIMARY KEY ("scopeId", "requestId")
);
CREATE INDEX "ai_generation_requests_scopeId_state_idx" ON "ai_generation_requests" ("scopeId", "state");

-- Server-owned tables only. No browser/PostgREST policies are granted.
ALTER TABLE "ai_generation_daily_budgets" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ai_generation_requests" ENABLE ROW LEVEL SECURITY;
