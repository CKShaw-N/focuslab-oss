// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import "dotenv/config";

import { z } from "zod";

import {
  releaseProfileSchema,
  validateReleaseEnvironment,
} from "../src/release/release-environment";

const argumentSchema = z.union([z.tuple([]), z.tuple([z.literal("--production")])]);

function main(): void {
  const argumentsInput = argumentSchema.parse(process.argv.slice(2));
  const profile = releaseProfileSchema.parse(
    argumentsInput[0] === "--production" ? "production" : "development",
  );
  const report = validateReleaseEnvironment(process.env, profile);

  console.log(`Release environment profile: ${report.profile}`);
  for (const check of report.checks) console.log(`PASS: ${check}`);
  console.log("Release environment check passed. No secret values were printed.");
}

try {
  main();
} catch (error: unknown) {
  if (error instanceof z.ZodError) {
    console.error("Release environment check failed:");
    for (const issue of error.issues) {
      const field = issue.path.length > 0 ? issue.path.join(".") : "configuration";
      console.error(`- ${field}: ${issue.message}`);
    }
  } else {
    console.error(error instanceof Error ? error.message : "Unknown release readiness error");
  }
  process.exitCode = 1;
}
