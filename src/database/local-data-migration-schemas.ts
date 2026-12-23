// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

import { moduleRepositoryEnvelopeSchema } from "@/module-system";
import { arithmeticRepositoryEnvelopeSchema } from "@/modules/arithmetic";
import { flashcardRepositoryEnvelopeSchema } from "@/modules/flashcards";
import { numberCodeRepositoryEnvelopeSchema } from "@/modules/number-memory";
import { schulteRepositoryEnvelopeSchema } from "@/modules/schulte-grid";
import { ARITHMETIC_REPOSITORY_STORAGE_KEY } from "@/services/arithmetic/local-storage-arithmetic-repository";
import { FLASHCARD_REPOSITORY_STORAGE_KEY } from "@/services/flashcards/local-storage-flashcard-repository";
import { MODULE_REPOSITORY_STORAGE_KEY } from "@/services/modules/local-storage-module-repository";
import { NUMBER_CODE_REPOSITORY_STORAGE_KEY } from "@/services/number-memory/local-storage-number-code-repository";
import { SCHULTE_REPOSITORY_STORAGE_KEY } from "@/services/schulte-grid/local-storage-schulte-repository";

export const localDataMigrationEnvelopeSchema = z.discriminatedUnion("storageKey", [
  z
    .object({
      storageKey: z.literal(MODULE_REPOSITORY_STORAGE_KEY),
      envelope: moduleRepositoryEnvelopeSchema,
    })
    .strict(),
  z
    .object({
      storageKey: z.literal(SCHULTE_REPOSITORY_STORAGE_KEY),
      envelope: schulteRepositoryEnvelopeSchema,
    })
    .strict(),
  z
    .object({
      storageKey: z.literal(FLASHCARD_REPOSITORY_STORAGE_KEY),
      envelope: flashcardRepositoryEnvelopeSchema,
    })
    .strict(),
  z
    .object({
      storageKey: z.literal(NUMBER_CODE_REPOSITORY_STORAGE_KEY),
      envelope: numberCodeRepositoryEnvelopeSchema,
    })
    .strict(),
  z
    .object({
      storageKey: z.literal(ARITHMETIC_REPOSITORY_STORAGE_KEY),
      envelope: arithmeticRepositoryEnvelopeSchema,
    })
    .strict(),
]);

export const localDataMigrationCountsSchema = z
  .object({
    moduleDefinitions: z.number().int().nonnegative(),
    moduleInstallations: z.number().int().nonnegative(),
    moduleSettings: z.number().int().nonnegative(),
    trainingSessions: z.number().int().nonnegative(),
    trainingEvents: z.number().int().nonnegative(),
    flashcardDecks: z.number().int().nonnegative(),
    flashcards: z.number().int().nonnegative(),
    reviewRecords: z.number().int().nonnegative(),
    numberCodes: z.number().int().nonnegative(),
    operationLogs: z.number().int().nonnegative(),
  })
  .strict();

export type LocalDataMigrationEnvelope = z.infer<typeof localDataMigrationEnvelopeSchema>;
export type LocalDataMigrationCounts = z.infer<typeof localDataMigrationCountsSchema>;
