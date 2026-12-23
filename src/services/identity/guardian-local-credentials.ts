// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { z } from "zod";

import { guardianPasswordHashSchema } from "@/schemas";

/**
 * First-time guardian setup from the browser, for a FocusLab that runs on the
 * family's own computer. The password hash and session secret are kept in a
 * private file next to the app instead of in `.env.local`.
 *
 * Setting the password needs a one-time code that only appears in the window
 * where FocusLab runs, so a child on another device can't claim it first. Once
 * a password exists, this path is closed for good.
 */

const storedCredentialsSchema = z
  .object({
    passwordHash: guardianPasswordHashSchema,
    sessionSecret: z.string().min(32).max(256),
    createdAt: z.string().datetime(),
  })
  .strict();

export type StoredGuardianCredentials = z.infer<typeof storedCredentialsSchema>;

export function guardianCredentialsPath(
  environment: Readonly<Record<string, string | undefined>> = process.env,
): string {
  return resolve(environment.FOCUSLAB_DATA_DIR ?? ".focuslab", "guardian.json");
}

export function readStoredGuardianCredentials(
  path: string = guardianCredentialsPath(),
): StoredGuardianCredentials | null {
  try {
    const parsed = storedCredentialsSchema.safeParse(JSON.parse(readFileSync(path, "utf8")));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Writes once: an existing file is never replaced from the browser. */
export function writeStoredGuardianCredentials(
  passwordHash: string,
  path: string = guardianCredentialsPath(),
  nowMs: number = Date.now(),
): StoredGuardianCredentials {
  const credentials = storedCredentialsSchema.parse({
    passwordHash,
    sessionSecret: randomBytes(32).toString("base64url"),
    createdAt: new Date(nowMs).toISOString(),
  });
  mkdirSync(dirname(path), { recursive: true, mode: 0o700 });
  writeFileSync(path, `${JSON.stringify(credentials, null, 2)}\n`, { flag: "wx", mode: 0o600 });
  return credentials;
}

export const SETUP_CODE_MAX_ATTEMPTS = 5;

interface SetupCodeState {
  code: string;
  attempts: number;
}

// Survives hot reloads in development, so the code in the window stays valid.
const setupCodeStore = globalThis as typeof globalThis & {
  __focuslabGuardianSetupCode?: SetupCodeState;
};

function announce(code: string, log: (line: string) => void) {
  log(
    [
      "",
      "────────────────────────────────────────",
      `  FocusLab 监护密码设置码：${code}`,
      "  在网页的“第一次设置”里输入这 6 位数字。",
      "────────────────────────────────────────",
      "",
    ].join("\n"),
  );
}

/** Makes sure a code exists, creating and printing a new one when needed. */
export function ensureGuardianSetupCode(log: (line: string) => void = console.info): void {
  if (setupCodeStore.__focuslabGuardianSetupCode) return;
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  setupCodeStore.__focuslabGuardianSetupCode = { code, attempts: 0 };
  announce(code, log);
}

/**
 * Checks a code from the page. After too many wrong tries the code is
 * replaced, and the new one appears in the window.
 */
export function checkGuardianSetupCode(
  input: string,
  log: (line: string) => void = console.info,
): boolean {
  const state = setupCodeStore.__focuslabGuardianSetupCode;
  if (!state) {
    ensureGuardianSetupCode(log);
    return false;
  }
  const expected = Buffer.from(state.code);
  const actual = Buffer.from(input);
  const matches = actual.length === expected.length && timingSafeEqual(actual, expected);
  if (matches) return true;
  state.attempts += 1;
  if (state.attempts >= SETUP_CODE_MAX_ATTEMPTS) {
    delete setupCodeStore.__focuslabGuardianSetupCode;
    ensureGuardianSetupCode(log);
  }
  return false;
}

export function clearGuardianSetupCode(): void {
  delete setupCodeStore.__focuslabGuardianSetupCode;
}
