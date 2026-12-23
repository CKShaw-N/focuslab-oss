// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { createHash } from "node:crypto";

import { z } from "zod";

const releaseFilePathSchema = z
  .string()
  .trim()
  .min(1)
  .max(500)
  .refine((value) => !value.includes("\0") && !/[\r\n]/u.test(value))
  .refine((value) => !value.startsWith("/") && !/^[a-zA-Z]:/u.test(value))
  .refine((value) => !/(?:^|\/)\.\.(?:\/|$)/u.test(value.replaceAll("\\", "/")));

const releaseFileListSchema = z.array(releaseFilePathSchema).max(20_000);

const excludedTopLevelPaths = new Set([
  ".git",
  ".next",
  ".npm-cache",
  "coverage",
  "node_modules",
  "outputs",
  "playwright-report",
  "test-results",
  "tmp",
  "work",
]);

function normalizeReleasePath(value: string): string {
  return value.replaceAll("\\", "/");
}

export function isReleaseSourceFile(filePathInput: unknown): boolean {
  const filePath = normalizeReleasePath(releaseFilePathSchema.parse(filePathInput));
  const topLevelPath = filePath.split("/", 1)[0];
  const baseName = filePath.split("/").at(-1);

  if (topLevelPath && excludedTopLevelPaths.has(topLevelPath)) return false;
  if (filePath === ".env.example" || filePath === "docker.env.example") return true;
  if (filePath === "docker.env") return false;
  if (baseName === ".env" || baseName?.startsWith(".env.")) return false;
  if (filePath.endsWith(".tsbuildinfo")) return false;
  return true;
}

export function selectReleaseSourceFiles(filePathsInput: unknown): readonly string[] {
  const filePaths = releaseFileListSchema.parse(filePathsInput);
  return Object.freeze(
    [...new Set(filePaths.map(normalizeReleasePath))]
      .filter((filePath) => isReleaseSourceFile(filePath))
      .sort((left, right) => left.localeCompare(right, "en")),
  );
}

export function calculateSha256(content: Uint8Array): string {
  return createHash("sha256").update(content).digest("hex");
}
