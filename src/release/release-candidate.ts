// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

export const releaseCandidateProfileSchema = z.enum(["development", "strict"]);

export type ReleaseCandidateProfile = z.infer<typeof releaseCandidateProfileSchema>;

const packageVersionSchema = z.string().regex(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/u);
const gitCommitSchema = z.string().regex(/^[0-9a-f]{40}$/u);
const repositoryLineSchema = z.string().trim().min(1).max(1_000);
const releasePathSchema = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine((value) => !value.includes("\0") && !/[\r\n]/u.test(value));
const migrationNameSchema = z.string().regex(/^\d{14}_[a-z0-9]+(?:_[a-z0-9]+)*$/u);

const releaseCandidateSnapshotSchema = z
  .object({
    dirtyEntries: z.array(repositoryLineSchema).max(20_000),
    dockerHasHealthcheck: z.boolean(),
    dockerRunsAsNonRoot: z.boolean(),
    existingFiles: z.array(releasePathSchema).max(1_000),
    gitBranch: z.string().trim().min(1).max(255),
    gitCommit: gitCommitSchema,
    migrations: z.array(migrationNameSchema).min(1).max(1_000),
    nextStandalone: z.boolean(),
    nodeVersion: z.string().regex(/^v?\d+\.\d+\.\d+(?:[-+].+)?$/u),
    packageVersion: packageVersionSchema,
    scripts: z.record(z.string().trim().min(1).max(100), z.string().trim().min(1).max(2_000)),
    trackedEnvironmentFiles: z.array(releasePathSchema).max(100),
  })
  .strict();

export type ReleaseCandidateSnapshot = z.infer<typeof releaseCandidateSnapshotSchema>;

export interface ReleaseCandidateReport {
  readonly checks: readonly string[];
  readonly profile: ReleaseCandidateProfile;
  readonly version: string;
}

export const requiredReleaseScripts = Object.freeze([
  "build",
  "db:migrate:deploy",
  "db:seed",
  "db:validate",
  "lint",
  "package:source",
  "release:check",
  "release:check:production",
  "release:signoff:draft",
  "release:signoff:final",
  "release:signoff:verify",
  "release:signoff:verify:final",
  "start",
  "test",
  "test:coverage",
  "test:db",
  "test:e2e",
  "typecheck",
] as const);

export const requiredReleaseFiles = Object.freeze([
  ".env.example",
  "BACKUP_AND_RESTORE.md",
  "DEPLOYMENT.md",
  "Dockerfile",
  "RELEASE_SIGNOFF.md",
  "TESTING.md",
  "docker-compose.yml",
  "docker.env.example",
  "prisma/schema.prisma",
] as const);

const allowedTrackedEnvironmentFiles = new Set([".env.example", "docker.env.example"]);

function getNodeMajorVersion(nodeVersion: string): number {
  const normalizedVersion = nodeVersion.startsWith("v") ? nodeVersion.slice(1) : nodeVersion;
  const [majorVersion] = normalizedVersion.split(".", 1);
  return z.coerce.number().int().nonnegative().parse(majorVersion);
}

export function validateReleaseCandidate(
  snapshotInput: unknown,
  profileInput: unknown = "development",
): ReleaseCandidateReport {
  const profile = releaseCandidateProfileSchema.parse(profileInput);
  const snapshot = releaseCandidateSnapshotSchema
    .superRefine((data, context) => {
      if (getNodeMajorVersion(data.nodeVersion) < 22) {
        context.addIssue({
          code: "custom",
          message: "must use Node.js 22 or newer",
          path: ["nodeVersion"],
        });
      }

      for (const scriptName of requiredReleaseScripts) {
        if (!data.scripts[scriptName]) {
          context.addIssue({
            code: "custom",
            message: `is missing required script: ${scriptName}`,
            path: ["scripts", scriptName],
          });
        }
      }

      const existingFileSet = new Set(data.existingFiles);
      for (const requiredFile of requiredReleaseFiles) {
        if (!existingFileSet.has(requiredFile)) {
          context.addIssue({
            code: "custom",
            message: `is missing required release file: ${requiredFile}`,
            path: ["existingFiles"],
          });
        }
      }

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

      for (const filePath of data.trackedEnvironmentFiles) {
        if (!allowedTrackedEnvironmentFiles.has(filePath)) {
          context.addIssue({
            code: "custom",
            message: `must not track environment file: ${filePath}`,
            path: ["trackedEnvironmentFiles"],
          });
        }
      }

      if (!data.nextStandalone) {
        context.addIssue({
          code: "custom",
          message: "must keep Next.js standalone output enabled",
          path: ["nextStandalone"],
        });
      }
      if (!data.dockerRunsAsNonRoot) {
        context.addIssue({
          code: "custom",
          message: "must run the production container as a non-root user",
          path: ["dockerRunsAsNonRoot"],
        });
      }
      if (!data.dockerHasHealthcheck) {
        context.addIssue({
          code: "custom",
          message: "must define a production container health check",
          path: ["dockerHasHealthcheck"],
        });
      }
      if (profile === "strict" && data.dirtyEntries.length > 0) {
        context.addIssue({
          code: "custom",
          message: "must be clean before a release candidate is tagged",
          path: ["dirtyEntries"],
        });
      }
    })
    .parse(snapshotInput);

  return {
    checks: Object.freeze([
      "runtime and package metadata",
      "required quality and deployment scripts",
      "release documentation and configuration files",
      "ordered database migration chain",
      "tracked environment secret boundary",
      "standalone non-root container and health check",
      profile === "strict" ? "clean release repository state" : "development repository state",
    ]),
    profile,
    version: snapshot.packageVersion,
  };
}
