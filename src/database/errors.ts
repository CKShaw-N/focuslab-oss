// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

export type DatabaseRepositoryErrorCode =
  "database-operation-failed" | "ownership-denied" | "unique-conflict";

export class DatabaseRepositoryError extends Error {
  readonly code: DatabaseRepositoryErrorCode;

  constructor(code: DatabaseRepositoryErrorCode, message: string) {
    super(message);
    this.name = "DatabaseRepositoryError";
    this.code = code;
  }
}
