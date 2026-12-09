-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UserRole" AS ENUM ('PARENT', 'ADMIN');

-- CreateEnum
CREATE TYPE "UserStatus" AS ENUM ('ACTIVE', 'SUSPENDED', 'CLOSED');

-- CreateEnum
CREATE TYPE "ModuleCategory" AS ENUM ('ATTENTION', 'MEMORY', 'LANGUAGE', 'MATH');

-- CreateEnum
CREATE TYPE "ModuleStatus" AS ENUM ('INSTALLED_ACTIVE', 'INSTALLED_DISABLED', 'UNINSTALLED', 'DEPRECATED');

-- CreateEnum
CREATE TYPE "TaskFrequency" AS ENUM ('DAILY', 'WEEKLY');

-- CreateEnum
CREATE TYPE "TrainingSessionStatus" AS ENUM ('RUNNING', 'COMPLETED', 'ABANDONED');

-- CreateEnum
CREATE TYPE "NumberCodeSource" AS ENUM ('SYSTEM', 'CUSTOM');

-- CreateEnum
CREATE TYPE "ArithmeticOperation" AS ENUM ('ADD', 'SUBTRACT', 'MULTIPLY', 'DIVIDE', 'MIXED');

-- CreateEnum
CREATE TYPE "ArithmeticCompletedBy" AS ENUM ('QUESTIONS_COMPLETE', 'TIME_LIMIT', 'ABANDONED');

-- CreateEnum
CREATE TYPE "FlashcardReviewRating" AS ENUM ('AGAIN', 'HARD', 'GOOD', 'EASY');

-- CreateTable
CREATE TABLE "users" (
    "id" UUID NOT NULL,
    "authUserId" UUID,
    "role" "UserRole" NOT NULL,
    "displayName" VARCHAR(80) NOT NULL,
    "status" "UserStatus" NOT NULL DEFAULT 'ACTIVE',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "users_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "child_profiles" (
    "id" UUID NOT NULL,
    "ownerUserId" UUID NOT NULL,
    "legacyProfileId" VARCHAR(64),
    "name" VARCHAR(40) NOT NULL,
    "age" SMALLINT NOT NULL,
    "timezone" VARCHAR(64) NOT NULL DEFAULT 'UTC',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "child_profiles_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "module_definitions" (
    "id" UUID NOT NULL,
    "moduleKey" VARCHAR(80) NOT NULL,
    "name" VARCHAR(120) NOT NULL,
    "description" TEXT NOT NULL,
    "currentVersion" VARCHAR(32) NOT NULL,
    "route" VARCHAR(255) NOT NULL,
    "settingsRoute" VARCHAR(255),
    "iconAsset" VARCHAR(255) NOT NULL,
    "category" "ModuleCategory" NOT NULL,
    "minAge" SMALLINT NOT NULL,
    "maxAge" SMALLINT NOT NULL,
    "supportedDevices" JSONB NOT NULL,
    "permissions" JSONB NOT NULL,
    "configurable" BOOLEAN NOT NULL DEFAULT false,
    "removable" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "module_definitions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "module_installations" (
    "id" UUID NOT NULL,
    "moduleDefinitionId" UUID NOT NULL,
    "installedVersion" VARCHAR(32) NOT NULL,
    "status" "ModuleStatus" NOT NULL DEFAULT 'INSTALLED_ACTIVE',
    "enabled" BOOLEAN NOT NULL DEFAULT true,
    "homeVisible" BOOLEAN NOT NULL DEFAULT true,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "installedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "uninstalledAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "module_installations_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "module_settings" (
    "id" UUID NOT NULL,
    "moduleInstallationId" UUID NOT NULL,
    "childProfileId" UUID,
    "scopeKey" VARCHAR(96) NOT NULL,
    "settingKey" VARCHAR(96) NOT NULL,
    "value" JSONB NOT NULL,
    "schemaVersion" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "module_settings_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "parent_module_permissions" (
    "id" UUID NOT NULL,
    "childProfileId" UUID NOT NULL,
    "moduleInstallationId" UUID NOT NULL,
    "authorized" BOOLEAN NOT NULL DEFAULT true,
    "allowedSizes" JSONB NOT NULL,
    "allowedModes" JSONB NOT NULL,
    "sessionMinutes" SMALLINT NOT NULL,
    "dailyMinutes" SMALLINT NOT NULL,
    "availabilityWindows" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "parent_module_permissions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "daily_tasks" (
    "id" UUID NOT NULL,
    "childProfileId" UUID NOT NULL,
    "createdByUserId" UUID NOT NULL,
    "moduleInstallationId" UUID NOT NULL,
    "sourceKey" VARCHAR(160) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "frequency" "TaskFrequency" NOT NULL,
    "targetMinutes" SMALLINT NOT NULL,
    "scheduledFor" DATE NOT NULL,
    "completedAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "daily_tasks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "training_sessions" (
    "id" UUID NOT NULL,
    "childProfileId" UUID NOT NULL,
    "moduleInstallationId" UUID NOT NULL,
    "sourceKey" VARCHAR(160) NOT NULL,
    "sessionKind" VARCHAR(80) NOT NULL,
    "status" "TrainingSessionStatus" NOT NULL,
    "startedAt" TIMESTAMPTZ(3) NOT NULL,
    "completedAt" TIMESTAMPTZ(3),
    "durationMs" INTEGER,
    "accuracy" DECIMAL(5,2),
    "errorCount" INTEGER NOT NULL DEFAULT 0,
    "settingsSnapshot" JSONB NOT NULL,
    "summary" JSONB NOT NULL,
    "schemaVersion" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "training_sessions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "training_events" (
    "id" UUID NOT NULL,
    "trainingSessionId" UUID NOT NULL,
    "sequence" INTEGER NOT NULL,
    "eventType" VARCHAR(80) NOT NULL,
    "occurredAt" TIMESTAMPTZ(3) NOT NULL,
    "durationMs" INTEGER,
    "correct" BOOLEAN,
    "payload" JSONB NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "training_events_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "flashcard_decks" (
    "id" UUID NOT NULL,
    "childProfileId" UUID NOT NULL,
    "sourceKey" VARCHAR(160) NOT NULL,
    "title" VARCHAR(120) NOT NULL,
    "description" TEXT,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "flashcard_decks_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "flashcards" (
    "id" UUID NOT NULL,
    "flashcardDeckId" UUID NOT NULL,
    "sourceKey" VARCHAR(160) NOT NULL,
    "frontText" TEXT NOT NULL,
    "backText" TEXT NOT NULL,
    "imageUrl" TEXT,
    "pronunciationText" TEXT,
    "exampleSentence" TEXT,
    "mnemonicHint" TEXT,
    "tags" TEXT[],
    "familiarity" SMALLINT NOT NULL DEFAULT 0,
    "nextReviewAt" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "flashcards_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "review_records" (
    "id" UUID NOT NULL,
    "flashcardId" UUID NOT NULL,
    "trainingSessionId" UUID,
    "sourceKey" VARCHAR(160) NOT NULL,
    "rating" "FlashcardReviewRating" NOT NULL,
    "reviewedAt" TIMESTAMPTZ(3) NOT NULL,
    "previousReviewAt" TIMESTAMPTZ(3),
    "nextReviewAt" TIMESTAMPTZ(3),
    "intervalMinutes" INTEGER NOT NULL,
    "familiarityBefore" SMALLINT NOT NULL,
    "familiarityAfter" SMALLINT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "review_records_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "number_codes" (
    "id" UUID NOT NULL,
    "childProfileId" UUID,
    "number" SMALLINT NOT NULL,
    "source" "NumberCodeSource" NOT NULL,
    "chinese" VARCHAR(80) NOT NULL,
    "english" VARCHAR(80) NOT NULL,
    "imageSource" TEXT NOT NULL,
    "action" TEXT NOT NULL,
    "story" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "number_codes_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "arithmetic_sessions" (
    "trainingSessionId" UUID NOT NULL,
    "operation" "ArithmeticOperation" NOT NULL,
    "minOperand" INTEGER NOT NULL,
    "maxOperand" INTEGER NOT NULL,
    "questionCount" INTEGER NOT NULL,
    "timeLimitSeconds" INTEGER,
    "allowNegative" BOOLEAN NOT NULL DEFAULT false,
    "allowRemainder" BOOLEAN NOT NULL DEFAULT false,
    "retryWrongAnswers" BOOLEAN NOT NULL DEFAULT true,
    "hintsEnabled" BOOLEAN NOT NULL DEFAULT true,
    "startingDifficulty" SMALLINT NOT NULL,
    "finalDifficulty" SMALLINT NOT NULL,
    "completedBy" "ArithmeticCompletedBy" NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "arithmetic_sessions_pkey" PRIMARY KEY ("trainingSessionId")
);

-- CreateTable
CREATE TABLE "operation_logs" (
    "id" UUID NOT NULL,
    "actorUserId" UUID,
    "moduleInstallationId" UUID,
    "action" VARCHAR(96) NOT NULL,
    "entityType" VARCHAR(96) NOT NULL,
    "entityId" VARCHAR(160) NOT NULL,
    "summary" TEXT NOT NULL,
    "metadata" JSONB NOT NULL,
    "requestId" VARCHAR(160),
    "occurredAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "operation_logs_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "data_migration_receipts" (
    "id" UUID NOT NULL,
    "childProfileId" UUID NOT NULL,
    "storageKey" VARCHAR(160) NOT NULL,
    "envelopeVersion" INTEGER NOT NULL,
    "sourceFingerprint" VARCHAR(128) NOT NULL,
    "importedCounts" JSONB NOT NULL,
    "importedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "data_migration_receipts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "users_authUserId_key" ON "users"("authUserId");

-- CreateIndex
CREATE INDEX "users_role_status_idx" ON "users"("role", "status");

-- CreateIndex
CREATE INDEX "users_deletedAt_idx" ON "users"("deletedAt");

-- CreateIndex
CREATE INDEX "child_profiles_ownerUserId_idx" ON "child_profiles"("ownerUserId");

-- CreateIndex
CREATE INDEX "child_profiles_deletedAt_idx" ON "child_profiles"("deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "child_profiles_ownerUserId_legacyProfileId_key" ON "child_profiles"("ownerUserId", "legacyProfileId");

-- CreateIndex
CREATE UNIQUE INDEX "module_definitions_moduleKey_key" ON "module_definitions"("moduleKey");

-- CreateIndex
CREATE INDEX "module_definitions_category_deletedAt_idx" ON "module_definitions"("category", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "module_installations_moduleDefinitionId_key" ON "module_installations"("moduleDefinitionId");

-- CreateIndex
CREATE INDEX "module_installations_enabled_homeVisible_sortOrder_idx" ON "module_installations"("enabled", "homeVisible", "sortOrder");

-- CreateIndex
CREATE INDEX "module_installations_status_idx" ON "module_installations"("status");

-- CreateIndex
CREATE INDEX "module_settings_childProfileId_deletedAt_idx" ON "module_settings"("childProfileId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "module_settings_moduleInstallationId_scopeKey_settingKey_key" ON "module_settings"("moduleInstallationId", "scopeKey", "settingKey");

-- CreateIndex
CREATE INDEX "parent_module_permissions_moduleInstallationId_authorized_d_idx" ON "parent_module_permissions"("moduleInstallationId", "authorized", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "parent_module_permissions_childProfileId_moduleInstallation_key" ON "parent_module_permissions"("childProfileId", "moduleInstallationId");

-- CreateIndex
CREATE INDEX "daily_tasks_childProfileId_scheduledFor_completedAt_idx" ON "daily_tasks"("childProfileId", "scheduledFor", "completedAt");

-- CreateIndex
CREATE INDEX "daily_tasks_moduleInstallationId_idx" ON "daily_tasks"("moduleInstallationId");

-- CreateIndex
CREATE UNIQUE INDEX "daily_tasks_childProfileId_sourceKey_key" ON "daily_tasks"("childProfileId", "sourceKey");

-- CreateIndex
CREATE INDEX "training_sessions_childProfileId_completedAt_idx" ON "training_sessions"("childProfileId", "completedAt" DESC);

-- CreateIndex
CREATE INDEX "training_sessions_moduleInstallationId_completedAt_idx" ON "training_sessions"("moduleInstallationId", "completedAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "training_sessions_childProfileId_sourceKey_key" ON "training_sessions"("childProfileId", "sourceKey");

-- CreateIndex
CREATE INDEX "training_events_trainingSessionId_occurredAt_idx" ON "training_events"("trainingSessionId", "occurredAt");

-- CreateIndex
CREATE UNIQUE INDEX "training_events_trainingSessionId_sequence_key" ON "training_events"("trainingSessionId", "sequence");

-- CreateIndex
CREATE INDEX "flashcard_decks_childProfileId_deletedAt_idx" ON "flashcard_decks"("childProfileId", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "flashcard_decks_childProfileId_sourceKey_key" ON "flashcard_decks"("childProfileId", "sourceKey");

-- CreateIndex
CREATE INDEX "flashcards_flashcardDeckId_deletedAt_idx" ON "flashcards"("flashcardDeckId", "deletedAt");

-- CreateIndex
CREATE INDEX "flashcards_nextReviewAt_deletedAt_idx" ON "flashcards"("nextReviewAt", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "flashcards_flashcardDeckId_sourceKey_key" ON "flashcards"("flashcardDeckId", "sourceKey");

-- CreateIndex
CREATE INDEX "review_records_flashcardId_reviewedAt_idx" ON "review_records"("flashcardId", "reviewedAt" DESC);

-- CreateIndex
CREATE INDEX "review_records_trainingSessionId_idx" ON "review_records"("trainingSessionId");

-- CreateIndex
CREATE UNIQUE INDEX "review_records_flashcardId_sourceKey_key" ON "review_records"("flashcardId", "sourceKey");

-- CreateIndex
CREATE INDEX "number_codes_childProfileId_number_deletedAt_idx" ON "number_codes"("childProfileId", "number", "deletedAt");

-- CreateIndex
CREATE INDEX "number_codes_source_deletedAt_idx" ON "number_codes"("source", "deletedAt");

-- CreateIndex
CREATE UNIQUE INDEX "operation_logs_requestId_key" ON "operation_logs"("requestId");

-- CreateIndex
CREATE INDEX "operation_logs_occurredAt_idx" ON "operation_logs"("occurredAt" DESC);

-- CreateIndex
CREATE INDEX "operation_logs_moduleInstallationId_occurredAt_idx" ON "operation_logs"("moduleInstallationId", "occurredAt" DESC);

-- CreateIndex
CREATE INDEX "operation_logs_entityType_entityId_idx" ON "operation_logs"("entityType", "entityId");

-- CreateIndex
CREATE INDEX "data_migration_receipts_childProfileId_importedAt_idx" ON "data_migration_receipts"("childProfileId", "importedAt" DESC);

-- CreateIndex
CREATE UNIQUE INDEX "data_migration_receipts_childProfileId_storageKey_sourceFin_key" ON "data_migration_receipts"("childProfileId", "storageKey", "sourceFingerprint");

-- AddForeignKey
ALTER TABLE "child_profiles" ADD CONSTRAINT "child_profiles_ownerUserId_fkey" FOREIGN KEY ("ownerUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "module_installations" ADD CONSTRAINT "module_installations_moduleDefinitionId_fkey" FOREIGN KEY ("moduleDefinitionId") REFERENCES "module_definitions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "module_settings" ADD CONSTRAINT "module_settings_moduleInstallationId_fkey" FOREIGN KEY ("moduleInstallationId") REFERENCES "module_installations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "module_settings" ADD CONSTRAINT "module_settings_childProfileId_fkey" FOREIGN KEY ("childProfileId") REFERENCES "child_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parent_module_permissions" ADD CONSTRAINT "parent_module_permissions_childProfileId_fkey" FOREIGN KEY ("childProfileId") REFERENCES "child_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "parent_module_permissions" ADD CONSTRAINT "parent_module_permissions_moduleInstallationId_fkey" FOREIGN KEY ("moduleInstallationId") REFERENCES "module_installations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_tasks" ADD CONSTRAINT "daily_tasks_childProfileId_fkey" FOREIGN KEY ("childProfileId") REFERENCES "child_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_tasks" ADD CONSTRAINT "daily_tasks_createdByUserId_fkey" FOREIGN KEY ("createdByUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "daily_tasks" ADD CONSTRAINT "daily_tasks_moduleInstallationId_fkey" FOREIGN KEY ("moduleInstallationId") REFERENCES "module_installations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_childProfileId_fkey" FOREIGN KEY ("childProfileId") REFERENCES "child_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_sessions" ADD CONSTRAINT "training_sessions_moduleInstallationId_fkey" FOREIGN KEY ("moduleInstallationId") REFERENCES "module_installations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "training_events" ADD CONSTRAINT "training_events_trainingSessionId_fkey" FOREIGN KEY ("trainingSessionId") REFERENCES "training_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "flashcard_decks" ADD CONSTRAINT "flashcard_decks_childProfileId_fkey" FOREIGN KEY ("childProfileId") REFERENCES "child_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "flashcards" ADD CONSTRAINT "flashcards_flashcardDeckId_fkey" FOREIGN KEY ("flashcardDeckId") REFERENCES "flashcard_decks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_records" ADD CONSTRAINT "review_records_flashcardId_fkey" FOREIGN KEY ("flashcardId") REFERENCES "flashcards"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "review_records" ADD CONSTRAINT "review_records_trainingSessionId_fkey" FOREIGN KEY ("trainingSessionId") REFERENCES "training_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "number_codes" ADD CONSTRAINT "number_codes_childProfileId_fkey" FOREIGN KEY ("childProfileId") REFERENCES "child_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "arithmetic_sessions" ADD CONSTRAINT "arithmetic_sessions_trainingSessionId_fkey" FOREIGN KEY ("trainingSessionId") REFERENCES "training_sessions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operation_logs" ADD CONSTRAINT "operation_logs_actorUserId_fkey" FOREIGN KEY ("actorUserId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "operation_logs" ADD CONSTRAINT "operation_logs_moduleInstallationId_fkey" FOREIGN KEY ("moduleInstallationId") REFERENCES "module_installations"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "data_migration_receipts" ADD CONSTRAINT "data_migration_receipts_childProfileId_fkey" FOREIGN KEY ("childProfileId") REFERENCES "child_profiles"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- Domain checks mirrored from the application's Zod schemas.
ALTER TABLE "child_profiles"
  ADD CONSTRAINT "child_profiles_age_check" CHECK ("age" BETWEEN 3 AND 18);

ALTER TABLE "module_definitions"
  ADD CONSTRAINT "module_definitions_age_range_check"
  CHECK ("minAge" BETWEEN 3 AND 18 AND "maxAge" BETWEEN 3 AND 18 AND "minAge" <= "maxAge"),
  ADD CONSTRAINT "module_definitions_key_check"
  CHECK ("moduleKey" ~ '^[a-z0-9]+(?:-[a-z0-9]+)*$');

ALTER TABLE "module_installations"
  ADD CONSTRAINT "module_installations_sort_order_check" CHECK ("sortOrder" BETWEEN 0 AND 10000),
  ADD CONSTRAINT "module_installations_state_check" CHECK (
    ("status" = 'INSTALLED_ACTIVE' AND "enabled" = true AND "uninstalledAt" IS NULL)
    OR ("status" = 'INSTALLED_DISABLED' AND "enabled" = false AND "uninstalledAt" IS NULL)
    OR ("status" = 'UNINSTALLED' AND "enabled" = false AND "homeVisible" = false AND "uninstalledAt" IS NOT NULL)
    OR ("status" = 'DEPRECATED')
  );

ALTER TABLE "module_settings"
  ADD CONSTRAINT "module_settings_schema_version_check" CHECK ("schemaVersion" >= 1),
  ADD CONSTRAINT "module_settings_scope_check" CHECK (
    ("childProfileId" IS NULL AND "scopeKey" = 'platform')
    OR ("childProfileId" IS NOT NULL AND "scopeKey" = 'child:' || "childProfileId"::text)
  );

ALTER TABLE "parent_module_permissions"
  ADD CONSTRAINT "parent_module_permissions_minutes_check"
  CHECK ("sessionMinutes" BETWEEN 1 AND 60 AND "dailyMinutes" BETWEEN 1 AND 180);

ALTER TABLE "daily_tasks"
  ADD CONSTRAINT "daily_tasks_target_minutes_check" CHECK ("targetMinutes" BETWEEN 1 AND 180);

ALTER TABLE "training_sessions"
  ADD CONSTRAINT "training_sessions_duration_check" CHECK ("durationMs" IS NULL OR "durationMs" >= 0),
  ADD CONSTRAINT "training_sessions_accuracy_check" CHECK ("accuracy" IS NULL OR "accuracy" BETWEEN 0 AND 100),
  ADD CONSTRAINT "training_sessions_error_count_check" CHECK ("errorCount" >= 0),
  ADD CONSTRAINT "training_sessions_schema_version_check" CHECK ("schemaVersion" >= 1),
  ADD CONSTRAINT "training_sessions_completion_check" CHECK (
    ("status" = 'RUNNING' AND "completedAt" IS NULL)
    OR ("status" IN ('COMPLETED', 'ABANDONED') AND "completedAt" IS NOT NULL)
  );

ALTER TABLE "training_events"
  ADD CONSTRAINT "training_events_sequence_check" CHECK ("sequence" >= 0),
  ADD CONSTRAINT "training_events_duration_check" CHECK ("durationMs" IS NULL OR "durationMs" >= 0);

ALTER TABLE "flashcards"
  ADD CONSTRAINT "flashcards_familiarity_check" CHECK ("familiarity" BETWEEN 0 AND 5),
  ADD CONSTRAINT "flashcards_tags_count_check" CHECK (cardinality("tags") <= 20);

ALTER TABLE "review_records"
  ADD CONSTRAINT "review_records_interval_check" CHECK ("intervalMinutes" BETWEEN 1 AND 525600),
  ADD CONSTRAINT "review_records_familiarity_check"
  CHECK ("familiarityBefore" BETWEEN 0 AND 5 AND "familiarityAfter" BETWEEN 0 AND 5);

ALTER TABLE "number_codes"
  ADD CONSTRAINT "number_codes_number_check" CHECK ("number" BETWEEN 0 AND 99),
  ADD CONSTRAINT "number_codes_source_owner_check" CHECK (
    ("source" = 'SYSTEM' AND "childProfileId" IS NULL)
    OR ("source" = 'CUSTOM' AND "childProfileId" IS NOT NULL)
  );

ALTER TABLE "arithmetic_sessions"
  ADD CONSTRAINT "arithmetic_sessions_operand_check"
  CHECK ("minOperand" BETWEEN 0 AND 9999 AND "maxOperand" BETWEEN 1 AND 10000 AND "minOperand" <= "maxOperand"),
  ADD CONSTRAINT "arithmetic_sessions_question_count_check" CHECK ("questionCount" BETWEEN 1 AND 100),
  ADD CONSTRAINT "arithmetic_sessions_time_limit_check" CHECK ("timeLimitSeconds" IS NULL OR "timeLimitSeconds" BETWEEN 0 AND 1800),
  ADD CONSTRAINT "arithmetic_sessions_difficulty_check"
  CHECK ("startingDifficulty" BETWEEN 1 AND 5 AND "finalDifficulty" BETWEEN 1 AND 5);

ALTER TABLE "data_migration_receipts"
  ADD CONSTRAINT "data_migration_receipts_version_check" CHECK ("envelopeVersion" >= 1);

-- Soft-deleted number-code overrides do not block a later replacement.
CREATE UNIQUE INDEX "number_codes_active_system_number_key"
  ON "number_codes"("number")
  WHERE "source" = 'SYSTEM' AND "childProfileId" IS NULL AND "deletedAt" IS NULL;

CREATE UNIQUE INDEX "number_codes_active_child_number_key"
  ON "number_codes"("childProfileId", "number")
  WHERE "source" = 'CUSTOM' AND "childProfileId" IS NOT NULL AND "deletedAt" IS NULL;
