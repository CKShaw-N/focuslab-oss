// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { execFileSync, spawnSync } from "node:child_process";
import { readFile, mkdir, mkdtemp, rmdir, unlink, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { basename, join, resolve } from "node:path";

import { z } from "zod";

import packageMetadata from "../package.json";
import { calculateSha256, selectReleaseSourceFiles } from "../src/release/source-package";

const packageVersionSchema = z.string().regex(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/);
const gitOutputSchema = z.string();

async function main(): Promise<void> {
  const repositoryRoot = resolve(process.cwd());
  const version = packageVersionSchema.parse(packageMetadata.version);
  const outputDirectory = resolve(repositoryRoot, "outputs", "releases");
  const archivePath = join(outputDirectory, `focuslab-web-v${version}-source.tar.gz`);
  const checksumPath = `${archivePath}.sha256`;
  const gitOutput = gitOutputSchema.parse(
    execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard", "-z"], {
      cwd: repositoryRoot,
      encoding: "utf8",
    }),
  );
  const sourceFiles = selectReleaseSourceFiles(
    gitOutput.split("\0").filter((filePath) => filePath.length > 0),
  );

  if (sourceFiles.length === 0) throw new Error("Source release contains no files");

  await mkdir(outputDirectory, { recursive: true });
  const temporaryDirectory = await mkdtemp(join(tmpdir(), "focuslab-release-"));
  const fileListPath = join(temporaryDirectory, "files.txt");

  try {
    await writeFile(fileListPath, `${sourceFiles.join("\n")}\n`, "utf8");
    const archiveResult = spawnSync("tar", ["-czf", archivePath, "-T", fileListPath], {
      cwd: repositoryRoot,
      encoding: "utf8",
    });
    if (archiveResult.error) throw archiveResult.error;
    if (archiveResult.status !== 0) {
      throw new Error(archiveResult.stderr.trim() || "Source archive creation failed");
    }

    const digest = calculateSha256(await readFile(archivePath));
    await writeFile(checksumPath, `${digest}  ${basename(archivePath)}\n`, "utf8");
    console.log(`Source archive: ${archivePath}`);
    console.log(`SHA256: ${digest}`);
    console.log(`Files: ${sourceFiles.length}`);
  } finally {
    await unlink(fileListPath).catch(() => undefined);
    await rmdir(temporaryDirectory).catch(() => undefined);
  }
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown source packaging error";
  console.error(message);
  process.exitCode = 1;
});
