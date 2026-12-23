// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { execFileSync } from "node:child_process";
import { readFile } from "node:fs/promises";
import { basename, join, resolve } from "node:path";

import { z } from "zod";

import packageMetadataInput from "../package.json";
import { verifyReleaseSignoff } from "../src/release/release-signoff";
import { calculateSha256 } from "../src/release/source-package";

const argumentSchema = z.union([z.tuple([]), z.tuple([z.literal("--final")])]);
const packageMetadataSchema = z
  .object({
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

function parseChecksumFile(contentInput: unknown): z.infer<typeof checksumRecordSchema> {
  const content = z.string().max(1_000).parse(contentInput).trim();
  const match = /^([0-9a-f]{64})  ([^\\/\r\n]+)$/u.exec(content);
  return checksumRecordSchema.parse({ digest: match?.[1], fileName: match?.[2] });
}

function readGitOutput(repositoryRoot: string, argumentsInput: readonly string[]): string {
  return commandOutputSchema.parse(
    execFileSync("git", [...argumentsInput], {
      cwd: repositoryRoot,
      encoding: "utf8",
    }),
  );
}

async function main(): Promise<void> {
  const argumentsInput = argumentSchema.parse(process.argv.slice(2));
  const requireFinal = argumentsInput[0] === "--final";
  const repositoryRoot = resolve(process.cwd());
  const packageMetadata = packageMetadataSchema.parse(packageMetadataInput);
  const outputDirectory = resolve(repositoryRoot, "outputs", "releases");
  const archiveFileName = `focuslab-web-v${packageMetadata.version}-source.tar.gz`;
  const archivePath = join(outputDirectory, archiveFileName);
  const signoffFileName = `focuslab-web-v${packageMetadata.version}-signoff.json`;
  const signoffPath = join(outputDirectory, signoffFileName);
  const signoffContent = await readFile(signoffPath, "utf8");
  const signoffChecksum = parseChecksumFile(await readFile(`${signoffPath}.sha256`, "utf8"));
  const actualSignoffDigest = calculateSha256(new TextEncoder().encode(signoffContent));

  if (
    signoffChecksum.fileName !== basename(signoffPath) ||
    signoffChecksum.digest !== actualSignoffDigest
  ) {
    throw new Error("Release sign-off checksum does not match the current record");
  }

  const archiveDigest = calculateSha256(await readFile(archivePath));
  const report = verifyReleaseSignoff(
    JSON.parse(signoffContent),
    {
      applicationVersion: packageMetadata.version,
      repositoryCommit: readGitOutput(repositoryRoot, ["rev-parse", "HEAD"]).trim(),
      sourceArtifactFileName: archiveFileName,
      sourceArtifactSha256: archiveDigest,
    },
    requireFinal,
  );

  console.log(`Release sign-off status: ${report.status}`);
  console.log(`Application version: ${report.version}`);
  for (const check of report.checks) console.log(`PASS: ${check}`);
  console.log("Release sign-off verification passed. No secret values were printed.");
}

main().catch((error: unknown) => {
  if (error instanceof z.ZodError) {
    console.error("Release sign-off verification failed:");
    for (const issue of error.issues) {
      const field = issue.path.length > 0 ? issue.path.join(".") : "signoff";
      console.error(`- ${field}: ${issue.message}`);
    }
  } else {
    console.error(error instanceof Error ? error.message : "Unknown release sign-off error");
  }
  process.exitCode = 1;
});
