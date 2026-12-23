// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { cookies } from "next/headers";
import type { NextResponse } from "next/server";

import { getPrismaClient } from "@/database/prisma-client";
import type { GuardianDeviceSession } from "@/generated/prisma/client";
import { productionAuthTokenSchema, type SupabaseAuthSession } from "@/schemas";

import {
  authorizeGuardianDeviceSession,
  GUARDIAN_DEVICE_SESSION_COOKIE,
} from "./guardian-device-session";
import {
  getSupabaseAuthUser,
  readSupabaseAuthConfiguration,
  refreshSupabaseSession,
} from "./supabase-auth";

export const PRODUCTION_GUARDIAN_ACCESS_COOKIE = "focuslab_auth_access";
export const PRODUCTION_GUARDIAN_REFRESH_COOKIE = "focuslab_auth_refresh";
export const PRODUCTION_GUARDIAN_REFRESH_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

export interface GuardianAccountIdentity {
  readonly authUserId: string | null;
  readonly id: string;
  readonly role: "ADMIN" | "PARENT";
  readonly status: "ACTIVE" | "CLOSED" | "SUSPENDED";
}

export interface GuardianAccountRepository {
  findByAuthUserId(authUserId: string): Promise<GuardianAccountIdentity | null>;
}

export interface AuthorizedGuardianIdentity {
  readonly account: GuardianAccountIdentity;
  readonly email: string;
}

export interface RefreshedGuardianSession {
  readonly identity: AuthorizedGuardianIdentity;
  readonly session: SupabaseAuthSession;
}

export interface AuthorizedProductionGuardianSession {
  readonly deviceSession: GuardianDeviceSession;
  readonly identity: AuthorizedGuardianIdentity;
}

function prismaGuardianAccountRepository(): GuardianAccountRepository {
  return {
    async findByAuthUserId(authUserId) {
      return getPrismaClient().user.findUnique({
        select: { authUserId: true, id: true, role: true, status: true },
        where: { authUserId },
      });
    },
  };
}

export function isActiveGuardianAccount(
  account: GuardianAccountIdentity | null,
): account is GuardianAccountIdentity {
  return (
    account !== null &&
    account.status === "ACTIVE" &&
    (account.role === "ADMIN" || account.role === "PARENT")
  );
}

export async function getAuthorizedSupabaseGuardian(
  accessToken: string,
  repository: GuardianAccountRepository = prismaGuardianAccountRepository(),
): Promise<AuthorizedGuardianIdentity | null> {
  const token = productionAuthTokenSchema.safeParse(accessToken);
  if (!token.success) return null;
  const configuration = readSupabaseAuthConfiguration();
  if (!configuration) return null;
  const authUser = await getSupabaseAuthUser(configuration, token.data);
  if (!authUser.success || !authUser.data.email) return null;
  const account = await repository.findByAuthUserId(authUser.data.id);
  if (!isActiveGuardianAccount(account)) return null;
  return { account, email: authUser.data.email };
}

export async function isAuthorizedSupabaseGuardian(
  accessToken: string,
  repository: GuardianAccountRepository = prismaGuardianAccountRepository(),
): Promise<boolean> {
  return (await getAuthorizedSupabaseGuardian(accessToken, repository)) !== null;
}

export async function getAuthorizedProductionGuardianSession(
  accessToken: string,
  deviceCredential: string | undefined,
): Promise<AuthorizedProductionGuardianSession | null> {
  const identity = await getAuthorizedSupabaseGuardian(accessToken);
  if (!identity) return null;
  const deviceSession = await authorizeGuardianDeviceSession(identity.account.id, deviceCredential);
  return deviceSession ? { deviceSession, identity } : null;
}

export async function refreshAuthorizedSupabaseGuardian(
  refreshToken: string,
  repository: GuardianAccountRepository = prismaGuardianAccountRepository(),
): Promise<RefreshedGuardianSession | null> {
  const token = productionAuthTokenSchema.safeParse(refreshToken);
  if (!token.success) return null;
  const configuration = readSupabaseAuthConfiguration();
  if (!configuration) return null;
  const refreshed = await refreshSupabaseSession(configuration, token.data);
  if (!refreshed.success) return null;
  const identity = await getAuthorizedSupabaseGuardian(refreshed.data.access_token, repository);
  return identity ? { identity, session: refreshed.data } : null;
}

function productionCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    maxAge,
    path: "/",
    sameSite: "strict" as const,
    secure: process.env.NODE_ENV === "production",
  };
}

export function setProductionGuardianSessionCookies(
  response: NextResponse,
  session: SupabaseAuthSession,
): void {
  response.cookies.set(
    PRODUCTION_GUARDIAN_ACCESS_COOKIE,
    session.access_token,
    productionCookieOptions(session.expires_in),
  );
  response.cookies.set(
    PRODUCTION_GUARDIAN_REFRESH_COOKIE,
    session.refresh_token,
    productionCookieOptions(PRODUCTION_GUARDIAN_REFRESH_MAX_AGE_SECONDS),
  );
}

export function clearProductionGuardianSessionCookies(response: NextResponse): void {
  response.cookies.set(PRODUCTION_GUARDIAN_ACCESS_COOKIE, "", productionCookieOptions(0));
  response.cookies.set(PRODUCTION_GUARDIAN_REFRESH_COOKIE, "", productionCookieOptions(0));
}

export async function isProductionGuardianAuthenticated(): Promise<boolean> {
  const configuration = readSupabaseAuthConfiguration();
  if (!configuration) return false;
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(PRODUCTION_GUARDIAN_ACCESS_COOKIE)?.value;
  const deviceCredential = cookieStore.get(GUARDIAN_DEVICE_SESSION_COOKIE)?.value;
  if (!accessToken || !deviceCredential) return false;
  return (await getAuthorizedProductionGuardianSession(accessToken, deviceCredential)) !== null;
}
