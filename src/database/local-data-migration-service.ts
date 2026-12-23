// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { createHash } from "node:crypto";

import { z, ZodError } from "zod";

import {
  ArithmeticCompletedBy,
  ArithmeticOperation,
  FlashcardReviewRating,
  ModuleCategory,
  ModuleStatus,
  NumberCodeSource,
  TrainingSessionStatus,
  type Prisma,
  type PrismaClient,
} from "@/generated/prisma/client";
import { ModuleRegistry, type ModuleDefinition } from "@/module-system";
import type { ArithmeticRepositoryEnvelope } from "@/modules/arithmetic";
import type { FlashcardRepositoryEnvelope } from "@/modules/flashcards";
import type { NumberCodeRepositoryEnvelope } from "@/modules/number-memory";
import type { SchulteRepositoryEnvelope } from "@/modules/schulte-grid";
import { ARITHMETIC_REPOSITORY_STORAGE_KEY } from "@/services/arithmetic/local-storage-arithmetic-repository";
import { FLASHCARD_REPOSITORY_STORAGE_KEY } from "@/services/flashcards/local-storage-flashcard-repository";
import { MODULE_REPOSITORY_STORAGE_KEY } from "@/services/modules/local-storage-module-repository";
import { NUMBER_CODE_REPOSITORY_STORAGE_KEY } from "@/services/number-memory/local-storage-number-code-repository";
import { SCHULTE_REPOSITORY_STORAGE_KEY } from "@/services/schulte-grid/local-storage-schulte-repository";

import { DatabaseRepositoryError } from "./errors";
import {
  localDataMigrationCountsSchema,
  localDataMigrationEnvelopeSchema,
  type LocalDataMigrationCounts,
  type LocalDataMigrationEnvelope,
} from "./local-data-migration-schemas";

const migrationIdentitySchema = z
  .object({
    childProfileId: z.uuid(),
    ownerUserId: z.uuid(),
  })
  .strict();
const jsonObjectSchema = z.record(z.string(), z.json());

const emptyCounts: LocalDataMigrationCounts = {
  moduleDefinitions: 0,
  moduleInstallations: 0,
  moduleSettings: 0,
  trainingSessions: 0,
  trainingEvents: 0,
  flashcardDecks: 0,
  flashcards: 0,
  reviewRecords: 0,
  numberCodes: 0,
  operationLogs: 0,
};

const categoryByDomain = {
  attention: ModuleCategory.ATTENTION,
  memory: ModuleCategory.MEMORY,
  language: ModuleCategory.LANGUAGE,
  math: ModuleCategory.MATH,
} as const;

const statusByDomain = {
  "installed-active": ModuleStatus.INSTALLED_ACTIVE,
  "installed-disabled": ModuleStatus.INSTALLED_DISABLED,
  uninstalled: ModuleStatus.UNINSTALLED,
  deprecated: ModuleStatus.DEPRECATED,
} as const;

const reviewRatingByDomain = {
  again: FlashcardReviewRating.AGAIN,
  hard: FlashcardReviewRating.HARD,
  good: FlashcardReviewRating.GOOD,
  easy: FlashcardReviewRating.EASY,
} as const;

const arithmeticOperationByDomain = {
  add: ArithmeticOperation.ADD,
  subtract: ArithmeticOperation.SUBTRACT,
  multiply: ArithmeticOperation.MULTIPLY,
  divide: ArithmeticOperation.DIVIDE,
  mixed: ArithmeticOperation.MIXED,
} as const;

const arithmeticCompletedByDomain = {
  "questions-complete": ArithmeticCompletedBy.QUESTIONS_COMPLETE,
  "time-limit": ArithmeticCompletedBy.TIME_LIMIT,
} as const;

export interface LocalDataMigrationServiceOptions {
  readonly childProfileId: unknown;
  readonly client: PrismaClient;
  readonly ownerUserId: unknown;
}

export interface LocalDataMigrationResult {
  readonly migrated: boolean;
  readonly sourceFingerprint: string;
  readonly counts: LocalDataMigrationCounts;
}

export class LocalDataMigrationService {
  readonly #childProfileId: string;
  readonly #client: PrismaClient;
  readonly #ownerUserId: string;

  constructor({ childProfileId, client, ownerUserId }: LocalDataMigrationServiceOptions) {
    const identity = migrationIdentitySchema.parse({ childProfileId, ownerUserId });
    this.#childProfileId = identity.childProfileId;
    this.#client = client;
    this.#ownerUserId = identity.ownerUserId;
  }

  async migrate(input: unknown): Promise<LocalDataMigrationResult> {
    const migration = localDataMigrationEnvelopeSchema.parse(input);
    const sourceFingerprint = this.createFingerprint(migration);

    try {
      return await this.#client.$transaction(async (transaction) => {
        await this.assertChildOwnership(transaction);
        const existingReceipt = await transaction.dataMigrationReceipt.findUnique({
          where: {
            childProfileId_storageKey_sourceFingerprint: {
              childProfileId: this.#childProfileId,
              storageKey: migration.storageKey,
              sourceFingerprint,
            },
          },
        });

        if (existingReceipt !== null) {
          return {
            migrated: false,
            sourceFingerprint,
            counts: localDataMigrationCountsSchema.parse(existingReceipt.importedCounts),
          };
        }

        const counts = await this.importEnvelope(transaction, migration, sourceFingerprint);
        await transaction.dataMigrationReceipt.create({
          data: {
            childProfileId: this.#childProfileId,
            storageKey: migration.storageKey,
            envelopeVersion: migration.envelope.schemaVersion,
            sourceFingerprint,
            importedCounts: counts,
          },
        });

        return { migrated: true, sourceFingerprint, counts };
      });
    } catch (error: unknown) {
      if (error instanceof ZodError || error instanceof DatabaseRepositoryError) throw error;

      const errorCode = z.object({ code: z.string() }).safeParse(error);
      if (errorCode.success && errorCode.data.code === "P2002") {
        throw new DatabaseRepositoryError(
          "unique-conflict",
          "Local data conflicts with an existing database record",
        );
      }

      throw new DatabaseRepositoryError(
        "database-operation-failed",
        "Local data could not be migrated",
      );
    }
  }

  private async importEnvelope(
    transaction: Prisma.TransactionClient,
    migration: LocalDataMigrationEnvelope,
    sourceFingerprint: string,
  ): Promise<LocalDataMigrationCounts> {
    switch (migration.storageKey) {
      case MODULE_REPOSITORY_STORAGE_KEY:
        return this.importModuleEnvelope(transaction, migration.envelope, sourceFingerprint);
      case SCHULTE_REPOSITORY_STORAGE_KEY:
        return this.importSchulteEnvelope(transaction, migration.envelope);
      case FLASHCARD_REPOSITORY_STORAGE_KEY:
        return this.importFlashcardEnvelope(transaction, migration.envelope);
      case NUMBER_CODE_REPOSITORY_STORAGE_KEY:
        return this.importNumberCodeEnvelope(transaction, migration.envelope);
      case ARITHMETIC_REPOSITORY_STORAGE_KEY:
        return this.importArithmeticEnvelope(transaction, migration.envelope);
    }
  }

  private async importModuleEnvelope(
    transaction: Prisma.TransactionClient,
    envelope: LocalDataMigrationEnvelope["envelope"],
    sourceFingerprint: string,
  ): Promise<LocalDataMigrationCounts> {
    if (!("modules" in envelope)) return emptyCounts;

    const modules = new ModuleRegistry(envelope.modules).list();
    const installationIdByModuleId = new Map<string, string>();

    for (const domainModule of modules) {
      const definition = await this.upsertModuleDefinition(transaction, domainModule);
      const installation = await transaction.moduleInstallation.upsert({
        where: { moduleDefinitionId: definition.id },
        create: {
          moduleDefinitionId: definition.id,
          installedVersion: domainModule.version,
          status: statusByDomain[domainModule.status],
          enabled: domainModule.enabled,
          homeVisible: domainModule.homeVisible,
          sortOrder: domainModule.order,
          uninstalledAt: domainModule.status === "uninstalled" ? new Date() : null,
        },
        update: {
          installedVersion: domainModule.version,
          status: statusByDomain[domainModule.status],
          enabled: domainModule.enabled,
          homeVisible: domainModule.homeVisible,
          sortOrder: domainModule.order,
          uninstalledAt: domainModule.status === "uninstalled" ? new Date() : null,
        },
      });
      installationIdByModuleId.set(domainModule.id, installation.id);
    }

    for (const operationLog of envelope.operationLogs) {
      const installationId = installationIdByModuleId.get(operationLog.moduleId);
      if (installationId === undefined) continue;

      await transaction.operationLog.create({
        data: {
          actorUserId: this.#ownerUserId,
          moduleInstallationId: installationId,
          action: operationLog.action,
          entityType: "module-installation",
          entityId: installationId,
          summary: operationLog.summary,
          metadata: { localOperationLogId: operationLog.id },
          requestId: this.createFingerprint({
            sourceFingerprint,
            operationLogId: operationLog.id,
          }),
          occurredAt: new Date(operationLog.occurredAt),
        },
      });
    }

    return {
      ...emptyCounts,
      moduleDefinitions: modules.length,
      moduleInstallations: modules.length,
      operationLogs: envelope.operationLogs.length,
    };
  }

  private async importSchulteEnvelope(
    transaction: Prisma.TransactionClient,
    envelope: SchulteRepositoryEnvelope,
  ): Promise<LocalDataMigrationCounts> {
    const installation = await this.getRequiredInstallation(transaction, "schulte-grid");
    await this.upsertChildSetting(transaction, installation.id, "schulte-settings", {
      ...envelope.settings,
    });

    let eventCount = 0;
    for (const record of envelope.records) {
      const session = await transaction.trainingSession.create({
        data: {
          childProfileId: this.#childProfileId,
          moduleInstallationId: installation.id,
          sourceKey: this.createSourceKey(SCHULTE_REPOSITORY_STORAGE_KEY, record.id),
          sessionKind: record.mode,
          status: TrainingSessionStatus.COMPLETED,
          startedAt: new Date(record.startedAt),
          completedAt: new Date(record.completedAt),
          durationMs: record.durationMs,
          accuracy: record.accuracy,
          errorCount: record.errors,
          settingsSnapshot: this.toJsonObject({
            gridSize: record.gridSize,
            gridOrder: record.gridOrder,
            targetSequence: record.targetSequence,
          }),
          summary: this.toJsonObject({
            averageClickMs: record.averageClickMs,
            slowestClickMs: record.slowestClickMs,
            interruptionCount: record.interruptionCount,
            analysis: record.analysis,
          }),
        },
      });
      let occurredAtMs = new Date(record.startedAt).getTime();

      for (const [index, durationMs] of record.clickIntervalsMs.entries()) {
        occurredAtMs += durationMs;
        await transaction.trainingEvent.create({
          data: {
            trainingSessionId: session.id,
            sequence: index,
            eventType: "target-click",
            occurredAt: new Date(occurredAtMs),
            durationMs,
            correct: !record.errorTargetIndexes.includes(index),
            payload: {
              target: record.targetSequence[index] ?? null,
              gridValue: record.gridOrder[index] ?? null,
            },
          },
        });
        eventCount += 1;
      }
    }

    return {
      ...emptyCounts,
      moduleSettings: 1,
      trainingSessions: envelope.records.length,
      trainingEvents: eventCount,
    };
  }

  private async importFlashcardEnvelope(
    transaction: Prisma.TransactionClient,
    envelope: FlashcardRepositoryEnvelope,
  ): Promise<LocalDataMigrationCounts> {
    const deckIdByLocalId = new Map<string, string>();
    const cardIdByLocalId = new Map<string, string>();

    for (const deck of envelope.decks) {
      const createdDeck = await transaction.flashcardDeck.create({
        data: {
          childProfileId: this.#childProfileId,
          sourceKey: this.createSourceKey(FLASHCARD_REPOSITORY_STORAGE_KEY, deck.id),
          title: deck.title,
          description: deck.description || null,
          createdAt: new Date(deck.createdAt),
          updatedAt: new Date(deck.updatedAt),
          deletedAt: deck.deletedAt === null ? null : new Date(deck.deletedAt),
        },
      });
      deckIdByLocalId.set(deck.id, createdDeck.id);
    }

    for (const card of envelope.cards) {
      const flashcardDeckId = deckIdByLocalId.get(card.deckId);
      if (flashcardDeckId === undefined) {
        throw new DatabaseRepositoryError(
          "database-operation-failed",
          "A flashcard references a missing deck",
        );
      }

      const createdCard = await transaction.flashcard.create({
        data: {
          flashcardDeckId,
          sourceKey: this.createSourceKey(FLASHCARD_REPOSITORY_STORAGE_KEY, card.id),
          frontText: card.frontText,
          backText: card.backText,
          imageUrl: card.imageUrl,
          pronunciationText: card.pronunciationText,
          exampleSentence: card.exampleSentence,
          mnemonicHint: card.mnemonicHint,
          tags: [...card.tags],
          familiarity: card.familiarity,
          nextReviewAt: new Date(card.nextReviewAt),
          createdAt: new Date(card.createdAt),
          updatedAt: new Date(card.updatedAt),
          deletedAt: card.deletedAt === null ? null : new Date(card.deletedAt),
        },
      });
      cardIdByLocalId.set(card.id, createdCard.id);
    }

    for (const review of envelope.reviewRecords) {
      const flashcardId = cardIdByLocalId.get(review.cardId);
      if (flashcardId === undefined) {
        throw new DatabaseRepositoryError(
          "database-operation-failed",
          "A review record references a missing flashcard",
        );
      }

      await transaction.reviewRecord.create({
        data: {
          flashcardId,
          sourceKey: this.createSourceKey(FLASHCARD_REPOSITORY_STORAGE_KEY, review.id),
          rating: reviewRatingByDomain[review.rating],
          reviewedAt: new Date(review.reviewedAt),
          previousReviewAt: new Date(review.previousReviewAt),
          nextReviewAt: new Date(review.nextReviewAt),
          intervalMinutes: review.intervalMinutes,
          familiarityBefore: review.familiarityBefore,
          familiarityAfter: review.familiarityAfter,
        },
      });
    }

    return {
      ...emptyCounts,
      flashcardDecks: envelope.decks.length,
      flashcards: envelope.cards.length,
      reviewRecords: envelope.reviewRecords.length,
    };
  }

  private async importNumberCodeEnvelope(
    transaction: Prisma.TransactionClient,
    envelope: NumberCodeRepositoryEnvelope,
  ): Promise<LocalDataMigrationCounts> {
    for (const override of envelope.overrides) {
      await transaction.numberCode.create({
        data: {
          childProfileId: this.#childProfileId,
          number: override.number,
          source: NumberCodeSource.CUSTOM,
          chinese: override.chinese,
          english: override.english,
          imageSource: override.imageSource,
          action: override.action,
          story: override.story,
          updatedAt: new Date(override.updatedAt),
        },
      });
    }

    return { ...emptyCounts, numberCodes: envelope.overrides.length };
  }

  private async importArithmeticEnvelope(
    transaction: Prisma.TransactionClient,
    envelope: ArithmeticRepositoryEnvelope,
  ): Promise<LocalDataMigrationCounts> {
    const installation = await this.getRequiredInstallation(transaction, "arithmetic");
    await this.upsertChildSetting(transaction, installation.id, "arithmetic-settings", {
      ...envelope.settings,
    });

    let eventCount = 0;
    for (const record of envelope.records) {
      const correctAttempts = record.attempts.filter((attempt) => attempt.correct).length;
      const accuracy =
        record.attempts.length === 0 ? 0 : (correctAttempts / record.attempts.length) * 100;
      const session = await transaction.trainingSession.create({
        data: {
          childProfileId: this.#childProfileId,
          moduleInstallationId: installation.id,
          sourceKey: this.createSourceKey(ARITHMETIC_REPOSITORY_STORAGE_KEY, record.id),
          sessionKind: "arithmetic",
          status: TrainingSessionStatus.COMPLETED,
          startedAt: new Date(record.startedAt),
          completedAt: new Date(record.completedAt),
          durationMs: new Date(record.completedAt).getTime() - new Date(record.startedAt).getTime(),
          accuracy,
          errorCount: record.attempts.length - correctAttempts,
          settingsSnapshot: this.toJsonObject({ ...record.settings }),
          summary: this.toJsonObject({
            attempts: record.attempts.length,
            correctAttempts,
          }),
          arithmeticDetail: {
            create: {
              operation: arithmeticOperationByDomain[record.settings.operation],
              minOperand: record.settings.minOperand,
              maxOperand: record.settings.maxOperand,
              questionCount: record.settings.questionCount,
              timeLimitSeconds: record.settings.timeLimitSeconds,
              allowNegative: record.settings.allowNegativeResults,
              allowRemainder: record.settings.allowRemainders,
              retryWrongAnswers: record.settings.repeatWrongAnswers,
              hintsEnabled: record.settings.showHints,
              startingDifficulty: record.settings.startingDifficulty,
              finalDifficulty: record.finalDifficulty,
              completedBy: arithmeticCompletedByDomain[record.completedBy],
            },
          },
        },
      });

      for (const [index, attempt] of record.attempts.entries()) {
        await transaction.trainingEvent.create({
          data: {
            trainingSessionId: session.id,
            sequence: index,
            eventType: "answer",
            occurredAt: new Date(attempt.answeredAt),
            durationMs: attempt.durationMs,
            correct: attempt.correct,
            payload: this.toJsonObject({
              question: attempt.question,
              submittedAnswer: attempt.submittedAnswer,
              retry: attempt.retry,
            }),
          },
        });
        eventCount += 1;
      }
    }

    return {
      ...emptyCounts,
      moduleSettings: 1,
      trainingSessions: envelope.records.length,
      trainingEvents: eventCount,
    };
  }

  private async upsertModuleDefinition(
    transaction: Prisma.TransactionClient,
    domainModule: ModuleDefinition,
  ) {
    return transaction.moduleDefinition.upsert({
      where: { moduleKey: domainModule.id },
      create: {
        moduleKey: domainModule.id,
        name: domainModule.name,
        description: domainModule.description ?? "",
        currentVersion: domainModule.version,
        route: domainModule.route,
        settingsRoute: domainModule.settingsRoute ?? null,
        iconAsset: domainModule.iconAsset,
        category: categoryByDomain[domainModule.category],
        minAge: domainModule.minAge,
        maxAge: domainModule.maxAge,
        supportedDevices: [...domainModule.supportedDevices],
        permissions: [...domainModule.permissions],
        configurable: domainModule.configurable,
        removable: domainModule.removable,
      },
      update: {
        name: domainModule.name,
        description: domainModule.description ?? "",
        currentVersion: domainModule.version,
        route: domainModule.route,
        settingsRoute: domainModule.settingsRoute ?? null,
        iconAsset: domainModule.iconAsset,
        category: categoryByDomain[domainModule.category],
        minAge: domainModule.minAge,
        maxAge: domainModule.maxAge,
        supportedDevices: [...domainModule.supportedDevices],
        permissions: [...domainModule.permissions],
        configurable: domainModule.configurable,
        removable: domainModule.removable,
      },
    });
  }

  private async upsertChildSetting(
    transaction: Prisma.TransactionClient,
    moduleInstallationId: string,
    settingKey: string,
    value: unknown,
  ): Promise<void> {
    const scopeKey = `child:${this.#childProfileId}`;
    await transaction.moduleSetting.upsert({
      where: {
        moduleInstallationId_scopeKey_settingKey: {
          moduleInstallationId,
          scopeKey,
          settingKey,
        },
      },
      create: {
        moduleInstallationId,
        childProfileId: this.#childProfileId,
        scopeKey,
        settingKey,
        value: this.toJsonObject(value),
      },
      update: {
        childProfileId: this.#childProfileId,
        value: this.toJsonObject(value),
        schemaVersion: 1,
        deletedAt: null,
      },
    });
  }

  private async getRequiredInstallation(transaction: Prisma.TransactionClient, moduleId: string) {
    const installation = await transaction.moduleInstallation.findFirst({
      where: { definition: { moduleKey: moduleId } },
    });
    if (installation === null) {
      throw new DatabaseRepositoryError(
        "database-operation-failed",
        `The module is not installed: ${moduleId}`,
      );
    }
    return installation;
  }

  private async assertChildOwnership(transaction: Prisma.TransactionClient): Promise<void> {
    const child = await transaction.childProfile.findFirst({
      where: {
        id: this.#childProfileId,
        ownerUserId: this.#ownerUserId,
        deletedAt: null,
      },
      select: { id: true },
    });

    if (child === null) {
      throw new DatabaseRepositoryError(
        "ownership-denied",
        "The child profile does not belong to the current parent",
      );
    }
  }

  private createSourceKey(storageKey: string, localId: string): string {
    return `${storageKey}:${localId}`;
  }

  private createFingerprint(input: unknown): string {
    return createHash("sha256").update(JSON.stringify(input), "utf8").digest("hex");
  }

  private toJsonObject(input: unknown): Prisma.InputJsonObject {
    return jsonObjectSchema.parse(input) as Prisma.InputJsonObject;
  }
}
