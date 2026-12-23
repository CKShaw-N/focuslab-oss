// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { execFileSync } from "node:child_process";
import { access, readFile, readdir } from "node:fs/promises";
import { resolve } from "node:path";

import { z } from "zod";

import {
  releaseCandidateProfileSchema,
  requiredReleaseFiles,
  validateReleaseCandidate,
} from "../src/release/release-candidate";

const argumentSchema = z.union([z.tuple([]), z.tuple([z.literal("--strict")])]);
const commandOutputSchema = z.string().max(2_000_000);
const sourceFileSchema = z.string().max(2_000_000);
const packageMetadataSchema = z
  .object({
    scripts: z.record(z.string(), z.string()),
    version: z.string(),
  })
  .passthrough();
const directoryEntrySchema = z
  .array(
    z
      .object({
        directory: z.boolean(),
        name: z.string().trim().min(1).max(255),
      })
      .strict(),
  )
  .max(10_000);

function readGitOutput(repositoryRoot: string, argumentsInput: readonly string[]): string {
  return commandOutputSchema.parse(
    execFileSync("git", [...argumentsInput], {
      cwd: repositoryRoot,
      encoding: "utf8",
    }),
  );
}

async function getExistingRequiredFiles(repositoryRoot: string): Promise<readonly string[]> {
  const results = await Promise.all(
    requiredReleaseFiles.map(async (filePath) => {
      try {
        await access(resolve(repositoryRoot, filePath));
        return [filePath];
      } catch {
        return [];
      }
    }),
  );
  return results.flat();
}

async function main(): Promise<void> {
  const argumentsInput = argumentSchema.parse(process.argv.slice(2));
  const profile = releaseCandidateProfileSchema.parse(
    argumentsInput[0] === "--strict" ? "strict" : "development",
  );
  const repositoryRoot = resolve(process.cwd());
  const packageMetadata = packageMetadataSchema.parse(
    JSON.parse(await readFile(resolve(repositoryRoot, "package.json"), "utf8")),
  );
  const nextConfigSource = sourceFileSchema.parse(
    await readFile(resolve(repositoryRoot, "next.config.ts"), "utf8"),
  );
  const dockerfileSource = sourceFileSchema.parse(
    await readFile(resolve(repositoryRoot, "Dockerfile"), "utf8"),
  );
  const migrationEntries = directoryEntrySchema.parse(
    (
      await readdir(resolve(repositoryRoot, "prisma", "migrations"), {
        withFileTypes: true,
      })
    ).map((entry) => ({
      directory: entry.isDirectory(),
      name: entry.name,
    })),
  );
  const trackedEnvironmentFiles = readGitOutput(repositoryRoot, [
    "ls-files",
    "-z",
    "--",
    ".env*",
    "docker.env",
    "docker.env.example",
  ])
    .split("\0")
    .filter((filePath) => filePath.length > 0);
  const dirtyEntries = readGitOutput(repositoryRoot, ["status", "--porcelain=v1"])
    .split(/\r?\n/u)
    .filter((entry) => entry.length > 0);

  const report = validateReleaseCandidate(
    {
      dirtyEntries,
      dockerHasHealthcheck: /^HEALTHCHECK\b/mu.test(dockerfileSource),
      dockerRunsAsNonRoot: /^USER\s+(?!root\b)\S+/mu.test(dockerfileSource),
      existingFiles: await getExistingRequiredFiles(repositoryRoot),
      gitBranch: readGitOutput(repositoryRoot, ["branch", "--show-current"]).trim(),
      gitCommit: readGitOutput(repositoryRoot, ["rev-parse", "HEAD"]).trim(),
      migrations: migrationEntries
        .filter((entry) => entry.directory)
        .map((entry) => entry.name)
        .sort((left, right) => left.localeCompare(right, "en")),
      nextStandalone: /output\s*:\s*["']standalone["']/u.test(nextConfigSource),
      nodeVersion: process.version,
      packageVersion: packageMetadata.version,
      scripts: packageMetadata.scripts,
      trackedEnvironmentFiles,
    },
    profile,
  );

  console.log(`Release candidate profile: ${report.profile}`);
  console.log(`Application version: ${report.version}`);
  for (const check of report.checks) console.log(`PASS: ${check}`);
  console.log("Release candidate structure check passed. No secret values were printed.");
}

main().catch((error: unknown) => {
  if (error instanceof z.ZodError) {
    console.error("Release candidate structure check failed:");
    for (const issue of error.issues) {
      const field = issue.path.length > 0 ? issue.path.join(".") : "candidate";
      console.error(`- ${field}: ${issue.message}`);
    }
  } else {
    console.error(error instanceof Error ? error.message : "Unknown release candidate error");
  }
  process.exitCode = 1;
});
