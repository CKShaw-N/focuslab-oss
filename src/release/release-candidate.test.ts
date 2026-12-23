// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import {
  requiredReleaseFiles,
  requiredReleaseScripts,
  validateReleaseCandidate,
} from "./release-candidate";

const validSnapshot = {
  dirtyEntries: [],
  dockerHasHealthcheck: true,
  dockerRunsAsNonRoot: true,
  existingFiles: [...requiredReleaseFiles],
  gitBranch: "phase-24-release-candidate",
  gitCommit: "a".repeat(40),
  migrations: ["20260716000000_initial_focuslab", "20260717000000_guardian_device_sessions"],
  nextStandalone: true,
  nodeVersion: "v22.18.0",
  packageVersion: "0.1.0",
  scripts: Object.fromEntries(requiredReleaseScripts.map((scriptName) => [scriptName, "command"])),
  trackedEnvironmentFiles: [".env.example", "docker.env.example"],
} as const;

describe("release candidate", () => {
  it("accepts a clean strict release candidate snapshot", () => {
    const report = validateReleaseCandidate(validSnapshot, "strict");

    expect(report.profile).toBe("strict");
    expect(report.version).toBe("0.1.0");
    expect(report.checks).toContain("clean release repository state");
  });

  it("allows the development check to run before phase files are committed", () => {
    expect(
      validateReleaseCandidate(
        { ...validSnapshot, dirtyEntries: [" M package.json", "?? phase-document.md"] },
        "development",
      ).profile,
    ).toBe("development");
  });

  it("rejects a dirty strict release candidate", () => {
    expect(() =>
      validateReleaseCandidate({ ...validSnapshot, dirtyEntries: [" M package.json"] }, "strict"),
    ).toThrow(/clean before a release candidate/u);
  });

  it("rejects missing release scripts and files", () => {
    const incompleteScripts = Object.fromEntries(
      Object.entries(validSnapshot.scripts).filter(([scriptName]) => scriptName !== "build"),
    );

    expect(() =>
      validateReleaseCandidate({
        ...validSnapshot,
        existingFiles: validSnapshot.existingFiles.filter((filePath) => filePath !== "Dockerfile"),
        scripts: incompleteScripts,
      }),
    ).toThrow();
  });

  it("rejects unsafe tracked environment files", () => {
    expect(() =>
      validateReleaseCandidate({
        ...validSnapshot,
        trackedEnvironmentFiles: [".env.example", ".env.production"],
      }),
    ).toThrow(/must not track environment file/u);
  });

  it("rejects unordered migrations and unsafe container settings", () => {
    expect(() =>
      validateReleaseCandidate({
        ...validSnapshot,
        dockerHasHealthcheck: false,
        dockerRunsAsNonRoot: false,
        migrations: [...validSnapshot.migrations].reverse(),
        nextStandalone: false,
        nodeVersion: "v20.19.0",
      }),
    ).toThrow();
  });
});
