// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

// Show Zod's built-in validation messages in Chinese instead of English.
z.config(z.locales.zhCN());

interface IssueLike {
  readonly message?: unknown;
}

function firstIssueMessage(cause: Error): string | null {
  if (cause.name !== "ZodError" || !("issues" in cause)) return null;
  const issues = (cause as Error & { issues: unknown }).issues;
  if (!Array.isArray(issues)) return null;
  const message = (issues[0] as IssueLike | undefined)?.message;
  return typeof message === "string" && message.trim() ? message : null;
}

/**
 * Turns an unknown thrown value into one short, readable sentence.
 * A Zod validation error otherwise shows as a raw JSON dump of every issue.
 */
export function errorMessage(cause: unknown, fallback: string): string {
  if (!(cause instanceof Error)) return fallback;
  const issueMessage = firstIssueMessage(cause);
  if (issueMessage) return issueMessage;
  if (cause.name === "ZodError") return fallback;
  return cause.message.trim() ? cause.message : fallback;
}
