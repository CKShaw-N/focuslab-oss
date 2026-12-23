// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { execFileSync } from "node:child_process";
import { readFile, mkdir, readdir, stat, writeFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";

import { z } from "zod";

import packageMetadataInput from "../package.json";
import { validateReleaseSignoff } from "../src/release/release-signoff";
import { calculateSha256 } from "../src/release/source-package";

const allowedArgumentSchema = z.enum([
  "--backup-verified",
  "--candidate-passed",
  "--container-rehearsal-passed",
  "--database-passed",
  "--draft",
  "--e2e-passed",
  "--final",
  "--production-environment-passed",
  "--quality-gates-passed",
  "--smoke-passed",
]);
const argumentsSchema = z
  .array(allowedArgumentSchema)
  .min(1)
  .max(10)
  .superRefine((argumentsInput, context) => {
    if (new Set(argumentsInput).size !== argumentsInput.length) {
      context.addIssue({ code: "custom", message: "must not contain duplicate flags" });
    }
    const modeCount =
      Number(argumentsInput.includes("--draft")) + Number(argumentsInput.includes("--final"));
    if (modeCount !== 1) {
      context.addIssue({
        code: "custom",
        message: "must include exactly one of --draft or --final",
      });
    }
  });
const packageMetadataSchema = z
  .object({
    name: z.string().trim().min(1).max(100),
    version: z.string().regex(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/u),
  })
  .passthrough();
const commandOutputSchema = z.string().max(2_000_000);
const checksumRecordSchema = z
  .object({
    digest: z.string().regex(/^[0-9a-f]{64}$/u),
    fileName: z.string().trim().min(1).max(255),
  })
  .strict();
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

function parseChecksumFile(contentInput: unknown): z.infer<typeof checksumRecordSchema> {
  const content = z.string().max(1_000).parse(contentInput).trim();
  const match = /^([0-9a-f]{64})  ([^\\/\r\n]+)$/u.exec(content);
  return checksumRecordSchema.parse({
    digest: match?.[1],
    fileName: match?.[2],
  });
}

async function main(): Promise<void> {
  const argumentsInput = argumentsSchema.parse(process.argv.slice(2));
  const argumentSet = new Set(argumentsInput);
  const status = argumentSet.has("--final") ? "final" : "draft";
  const repositoryRoot = resolve(process.cwd());
  const packageMetadata = packageMetadataSchema.parse(packageMetadataInput);
  const outputDirectory = resolve(repositoryRoot, "outputs", "releases");
  const archiveFileName = `focuslab-web-v${packageMetadata.version}-source.tar.gz`;
  const archivePath = join(outputDirectory, archiveFileName);
  const archiveChecksumPath = `${archivePath}.sha256`;
  const signoffPath = join(
    outputDirectory,
    `focuslab-web-v${packageMetadata.version}-signoff.json`,
  );
  const signoffChecksumPath = `${signoffPath}.sha256`;

  const dirtyEntries = readGitOutput(repositoryRoot, ["status", "--porcelain=v1"])
    .split(/\r?\n/u)
    .filter((entry) => entry.length > 0);
  if (status === "final" && dirtyEntries.length > 0) {
    throw new Error("Final release sign-off requires a clean Git working tree");
  }

  const archiveContent = await readFile(archivePath).catch(() => {
    throw new Error("Source artifact is missing; run npm run package:source first");
  });
  const actualArchiveDigest = calculateSha256(archiveContent);
  const recordedArchiveChecksum = parseChecksumFile(
    await readFile(archiveChecksumPath, "utf8").catch(() => {
      throw new Error("Source artifact checksum is missing; run npm run package:source first");
    }),
  );
  if (
    recordedArchiveChecksum.fileName !== archiveFileName ||
    recordedArchiveChecksum.digest !== actualArchiveDigest
  ) {
    throw new Error("Source artifact checksum does not match the current archive");
  }

  const migrationEntries = directoryEntrySchema.parse(
    (
      await readdir(resolve(repositoryRoot, "prisma", "migrations"), {
        withFileTypes: true,
      })
    ).map((entry) => ({ directory: entry.isDirectory(), name: entry.name })),
  );
  const signoff = validateReleaseSignoff({
    application: {
      name: packageMetadata.name,
      version: packageMetadata.version,
    },
    evidence: {
      backupVerified: argumentSet.has("--backup-verified"),
      candidateStructurePassed: argumentSet.has("--candidate-passed"),
      containerRehearsalPassed: argumentSet.has("--container-rehearsal-passed"),
      databaseTestsPassed: argumentSet.has("--database-passed"),
      endToEndTestsPassed: argumentSet.has("--e2e-passed"),
      manualSmokePassed: argumentSet.has("--smoke-passed"),
      productionEnvironmentPassed: argumentSet.has("--production-environment-passed"),
      qualityGatesPassed: argumentSet.has("--quality-gates-passed"),
    },
    formatVersion: 1,
    generatedAt: new Date().toISOString(),
    migrations: migrationEntries
      .filter((entry) => entry.directory)
      .map((entry) => entry.name)
      .sort((left, right) => left.localeCompare(right, "en")),
    repository: {
      branch: readGitOutput(repositoryRoot, ["branch", "--show-current"]).trim(),
      commit: readGitOutput(repositoryRoot, ["rev-parse", "HEAD"]).trim(),
    },
    sourceArtifact: {
      bytes: (await stat(archivePath)).size,
      fileName: archiveFileName,
      sha256: actualArchiveDigest,
    },
    status,
  });

  await mkdir(outputDirectory, { recursive: true });
  const serializedSignoff = `${JSON.stringify(signoff, null, 2)}\n`;
  await writeFile(signoffPath, serializedSignoff, "utf8");
  const signoffDigest = calculateSha256(new TextEncoder().encode(serializedSignoff));
  await writeFile(signoffChecksumPath, `${signoffDigest}  ${basename(signoffPath)}\n`, "utf8");

  console.log(`Release sign-off status: ${signoff.status}`);
  console.log(`Application version: ${signoff.application.version}`);
  console.log(`Repository commit: ${signoff.repository.commit}`);
  console.log(`Source artifact SHA256: ${signoff.sourceArtifact.sha256}`);
  console.log(`Sign-off record: ${signoffPath}`);
  console.log(`Sign-off SHA256: ${signoffDigest}`);
  console.log("No secret values were read or printed.");
}

main().catch((error: unknown) => {
  if (error instanceof z.ZodError) {
    console.error("Release sign-off creation failed:");
    for (const issue of error.issues) {
      const field = issue.path.length > 0 ? issue.path.join(".") : "signoff";
      console.error(`- ${field}: ${issue.message}`);
    }
  } else {
    console.error(error instanceof Error ? error.message : "Unknown release sign-off error");
  }
  process.exitCode = 1;
});
