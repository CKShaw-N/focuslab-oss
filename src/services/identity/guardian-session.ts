// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { createHmac, randomBytes, scryptSync, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { z } from "zod";

import { guardianPasswordHashSchema, guardianPasswordSchema } from "@/schemas";

import {
  guardianCredentialsPath,
  readStoredGuardianCredentials,
  type StoredGuardianCredentials,
} from "./guardian-local-credentials";

export const GUARDIAN_SESSION_COOKIE = "focuslab_guardian_session";
export const GUARDIAN_SESSION_MAX_AGE_SECONDS = 60 * 60 * 8;

const SESSION_VERSION = "v1";
const KEY_BYTES = 64;

const guardianSessionEnvironmentSchema = z
  .object({
    FOCUSLAB_GUARDIAN_PASSWORD_HASH: guardianPasswordHashSchema,
    FOCUSLAB_GUARDIAN_SESSION_SECRET: z.string().min(32).max(256),
  })
  .strict();

const localGuardianLoginOverrideSchema = z.enum(["true", "false"]);

export interface GuardianSessionConfiguration {
  readonly passwordHash: string;
  readonly sessionSecret: string;
}

export function createGuardianPasswordHash(
  passwordInput: unknown,
  salt: Uint8Array = randomBytes(16),
): string {
  const password = guardianPasswordSchema.parse(passwordInput);
  const digest = scryptSync(password, salt, KEY_BYTES);
  return `scrypt$${Buffer.from(salt).toString("base64url")}$${digest.toString("base64url")}`;
}

export function verifyGuardianPassword(passwordInput: unknown, encodedHashInput: unknown): boolean {
  const password = guardianPasswordSchema.safeParse(passwordInput);
  const encodedHash = guardianPasswordHashSchema.safeParse(encodedHashInput);
  if (!password.success || !encodedHash.success) return false;

  const [, saltText, expectedText] = encodedHash.data.split("$");
  if (!saltText || !expectedText) return false;

  const expected = Buffer.from(expectedText, "base64url");
  const actual = scryptSync(password.data, Buffer.from(saltText, "base64url"), expected.length);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function sessionSignature(payload: string, secret: string): string {
  return createHmac("sha256", secret).update(payload).digest("base64url");
}

export function createGuardianSessionToken(
  sessionSecret: string,
  nowMs: number = Date.now(),
): string {
  const expiresAt = nowMs + GUARDIAN_SESSION_MAX_AGE_SECONDS * 1_000;
  const payload = `${SESSION_VERSION}.${expiresAt}`;
  return `${payload}.${sessionSignature(payload, sessionSecret)}`;
}

export function verifyGuardianSessionToken(
  tokenInput: unknown,
  sessionSecret: string,
  nowMs: number = Date.now(),
): boolean {
  if (typeof tokenInput !== "string" || tokenInput.length > 256) return false;
  const [version, expiresAtText, signatureText, extra] = tokenInput.split(".");
  if (version !== SESSION_VERSION || !expiresAtText || !signatureText || extra !== undefined) {
    return false;
  }

  const expiresAt = Number(expiresAtText);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= nowMs) return false;

  const payload = `${version}.${expiresAtText}`;
  const expected = Buffer.from(sessionSignature(payload, sessionSecret), "base64url");
  const actual = Buffer.from(signatureText, "base64url");
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function readGuardianSessionConfiguration(
  environment: Readonly<Record<string, string | undefined>> = process.env,
  readStored: (
    path: string,
  ) => Pick<
    StoredGuardianCredentials,
    "passwordHash" | "sessionSecret"
  > | null = readStoredGuardianCredentials,
): GuardianSessionConfiguration | null {
  const parsed = guardianSessionEnvironmentSchema.safeParse({
    FOCUSLAB_GUARDIAN_PASSWORD_HASH: environment.FOCUSLAB_GUARDIAN_PASSWORD_HASH,
    FOCUSLAB_GUARDIAN_SESSION_SECRET: environment.FOCUSLAB_GUARDIAN_SESSION_SECRET,
  });
  if (!parsed.success) {
    // Server settings win; the file from the in-page first-time setup is the fallback.
    if (
      environment.FOCUSLAB_GUARDIAN_PASSWORD_HASH ||
      environment.FOCUSLAB_GUARDIAN_SESSION_SECRET
    ) {
      return null;
    }
    const stored = readStored(guardianCredentialsPath(environment));
    return stored
      ? { passwordHash: stored.passwordHash, sessionSecret: stored.sessionSecret }
      : null;
  }
  return {
    passwordHash: parsed.data.FOCUSLAB_GUARDIAN_PASSWORD_HASH,
    sessionSecret: parsed.data.FOCUSLAB_GUARDIAN_SESSION_SECRET,
  };
}

export function isLocalGuardianLoginEnabled(
  environment: Readonly<Record<string, string | undefined>> = process.env,
): boolean {
  const override = localGuardianLoginOverrideSchema.safeParse(
    environment.FOCUSLAB_ALLOW_LOCAL_GUARDIAN_LOGIN,
  );
  if (override.success) return override.data === "true";
  return environment.NODE_ENV !== "production";
}

export async function isGuardianAuthenticated(): Promise<boolean> {
  if (!isLocalGuardianLoginEnabled()) return false;
  const configuration = readGuardianSessionConfiguration();
  if (!configuration) return false;
  const cookieStore = await cookies();
  return verifyGuardianSessionToken(
    cookieStore.get(GUARDIAN_SESSION_COOKIE)?.value,
    configuration.sessionSecret,
  );
}
