// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

export const releaseSignoffStatusSchema = z.enum(["draft", "final"]);

export type ReleaseSignoffStatus = z.infer<typeof releaseSignoffStatusSchema>;

const semanticVersionSchema = z.string().regex(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/u);
const gitCommitSchema = z.string().regex(/^[0-9a-f]{40}$/u);
const sha256Schema = z.string().regex(/^[0-9a-f]{64}$/u);
const migrationNameSchema = z.string().regex(/^\d{14}_[a-z0-9]+(?:_[a-z0-9]+)*$/u);
const safeFileNameSchema = z
  .string()
  .trim()
  .min(1)
  .max(255)
  .refine((value) => !/[\\/\r\n\0]/u.test(value));

export const releaseSignoffEvidenceSchema = z
  .object({
    backupVerified: z.boolean(),
    candidateStructurePassed: z.boolean(),
    containerRehearsalPassed: z.boolean(),
    databaseTestsPassed: z.boolean(),
    endToEndTestsPassed: z.boolean(),
    manualSmokePassed: z.boolean(),
    productionEnvironmentPassed: z.boolean(),
    qualityGatesPassed: z.boolean(),
  })
  .strict();

export type ReleaseSignoffEvidence = z.infer<typeof releaseSignoffEvidenceSchema>;

export const releaseSignoffSchema = z
  .object({
    application: z
      .object({
        name: z.string().trim().min(1).max(100),
        version: semanticVersionSchema,
      })
      .strict(),
    evidence: releaseSignoffEvidenceSchema,
    formatVersion: z.literal(1),
    generatedAt: z.iso.datetime(),
    migrations: z.array(migrationNameSchema).min(1).max(1_000),
    repository: z
      .object({
        branch: z.string().trim().min(1).max(255),
        commit: gitCommitSchema,
      })
      .strict(),
    sourceArtifact: z
      .object({
        bytes: z.number().int().positive(),
        fileName: safeFileNameSchema,
        sha256: sha256Schema,
      })
      .strict(),
    status: releaseSignoffStatusSchema,
  })
  .strict()
  .superRefine((data, context) => {
    const sortedMigrations = [...data.migrations].sort((left, right) =>
      left.localeCompare(right, "en"),
    );
    if (new Set(data.migrations).size !== data.migrations.length) {
      context.addIssue({
        code: "custom",
        message: "must not contain duplicate migration directories",
        path: ["migrations"],
      });
    }
    if (data.migrations.some((migration, index) => migration !== sortedMigrations[index])) {
      context.addIssue({
        code: "custom",
        message: "must be ordered by migration timestamp",
        path: ["migrations"],
      });
    }

    if (data.status !== "final") return;
    for (const [field, passed] of Object.entries(data.evidence)) {
      if (!passed) {
        context.addIssue({
          code: "custom",
          message: "must be confirmed before final release sign-off",
          path: ["evidence", field],
        });
      }
    }
  });

export type ReleaseSignoff = z.infer<typeof releaseSignoffSchema>;

const releaseSignoffMatchSchema = z
  .object({
    applicationVersion: semanticVersionSchema,
    repositoryCommit: gitCommitSchema,
    sourceArtifactFileName: safeFileNameSchema,
    sourceArtifactSha256: sha256Schema,
  })
  .strict();

export interface ReleaseSignoffVerificationReport {
  readonly checks: readonly string[];
  readonly status: ReleaseSignoffStatus;
  readonly version: string;
}

export function validateReleaseSignoff(signoffInput: unknown): ReleaseSignoff {
  return releaseSignoffSchema.parse(signoffInput);
}

export function verifyReleaseSignoff(
  signoffInput: unknown,
  currentInput: unknown,
  requireFinal = false,
): ReleaseSignoffVerificationReport {
  const signoff = validateReleaseSignoff(signoffInput);
  const current = releaseSignoffMatchSchema.parse(currentInput);

  if (requireFinal && signoff.status !== "final") {
    throw new Error("Release sign-off must have final status");
  }
  if (signoff.application.version !== current.applicationVersion) {
    throw new Error("Release sign-off application version does not match package metadata");
  }
  if (signoff.repository.commit !== current.repositoryCommit) {
    throw new Error("Release sign-off commit does not match the current repository commit");
  }
  if (signoff.sourceArtifact.fileName !== current.sourceArtifactFileName) {
    throw new Error("Release sign-off source artifact name does not match the current artifact");
  }
  if (signoff.sourceArtifact.sha256 !== current.sourceArtifactSha256) {
    throw new Error(
      "Release sign-off source artifact checksum does not match the current artifact",
    );
  }

  return {
    checks: Object.freeze([
      "application version",
      "repository commit",
      "source artifact identity",
      "source artifact checksum",
      requireFinal ? "final evidence confirmations" : "draft or final evidence structure",
    ]),
    status: signoff.status,
    version: signoff.application.version,
  };
}
