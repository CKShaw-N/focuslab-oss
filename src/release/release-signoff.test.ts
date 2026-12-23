// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { validateReleaseSignoff, verifyReleaseSignoff } from "./release-signoff";

const completeEvidence = {
  backupVerified: true,
  candidateStructurePassed: true,
  containerRehearsalPassed: true,
  databaseTestsPassed: true,
  endToEndTestsPassed: true,
  manualSmokePassed: true,
  productionEnvironmentPassed: true,
  qualityGatesPassed: true,
} as const;

const validSignoff = {
  application: {
    name: "focus-learning-platform",
    version: "0.1.0",
  },
  evidence: completeEvidence,
  formatVersion: 1,
  generatedAt: "2026-07-18T00:00:00.000Z",
  migrations: ["20260716000000_initial_focuslab", "20260717000000_guardian_device_sessions"],
  repository: {
    branch: "phase-25-release-signoff",
    commit: "a".repeat(40),
  },
  sourceArtifact: {
    bytes: 42,
    fileName: "focuslab-web-v0.1.0-source.tar.gz",
    sha256: "b".repeat(64),
  },
  status: "final",
} as const;

describe("release sign-off", () => {
  it("accepts a final record with every required confirmation", () => {
    const signoff = validateReleaseSignoff(validSignoff);

    expect(signoff.status).toBe("final");
    expect(signoff.evidence.manualSmokePassed).toBe(true);
  });

  it("allows a draft with pending confirmations", () => {
    expect(
      validateReleaseSignoff({
        ...validSignoff,
        evidence: { ...completeEvidence, manualSmokePassed: false },
        status: "draft",
      }).status,
    ).toBe("draft");
  });

  it("rejects a final record with pending confirmations", () => {
    expect(() =>
      validateReleaseSignoff({
        ...validSignoff,
        evidence: { ...completeEvidence, backupVerified: false },
      }),
    ).toThrow(/confirmed before final release sign-off/u);
  });

  it("rejects duplicate or unordered migrations", () => {
    expect(() =>
      validateReleaseSignoff({
        ...validSignoff,
        migrations: [...validSignoff.migrations].reverse(),
      }),
    ).toThrow(/ordered by migration timestamp/u);
  });

  it("verifies the sign-off against the current commit and source artifact", () => {
    const report = verifyReleaseSignoff(
      validSignoff,
      {
        applicationVersion: "0.1.0",
        repositoryCommit: "a".repeat(40),
        sourceArtifactFileName: "focuslab-web-v0.1.0-source.tar.gz",
        sourceArtifactSha256: "b".repeat(64),
      },
      true,
    );

    expect(report.status).toBe("final");
    expect(report.checks).toContain("source artifact checksum");
  });

  it("rejects a stale commit or artifact checksum", () => {
    expect(() =>
      verifyReleaseSignoff(validSignoff, {
        applicationVersion: "0.1.0",
        repositoryCommit: "c".repeat(40),
        sourceArtifactFileName: "focuslab-web-v0.1.0-source.tar.gz",
        sourceArtifactSha256: "d".repeat(64),
      }),
    ).toThrow(/current repository commit/u);
  });
});
