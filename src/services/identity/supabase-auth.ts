// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

import {
  productionAuthErrorSchema,
  productionGuardianLoginSchema,
  productionGuardianPasswordUpdateSchema,
  productionAuthTokenSchema,
  supabaseAuthSessionSchema,
  supabaseAuthUserSchema,
  type ProductionGuardianLogin,
  type ProductionGuardianPasswordUpdate,
  type SupabaseAuthSession,
  type SupabaseAuthUser,
} from "@/schemas";

const supabaseAuthEnvironmentSchema = z
  .object({
    SUPABASE_ANON_KEY: z.string().min(20).max(4096),
    SUPABASE_AUTH_REDIRECT_URL: z.string().url().max(2048).optional(),
    SUPABASE_URL: z.string().url().max(2048),
  })
  .strict();

export interface SupabaseAuthConfiguration {
  readonly anonKey: string;
  readonly redirectUrl?: string;
  readonly url: string;
}

export type SupabaseAuthResult<T> =
  { readonly data: T; readonly success: true } | { readonly code: string; readonly success: false };

type AuthFetch = typeof fetch;

function normalizedBaseUrl(value: string): string {
  return value.replace(/\/+$/u, "");
}

function authHeaders(configuration: SupabaseAuthConfiguration, accessToken?: string): HeadersInit {
  return {
    ...(accessToken ? { authorization: `Bearer ${accessToken}` } : {}),
    apikey: configuration.anonKey,
    "content-type": "application/json",
  };
}

async function errorCode(response: Response): Promise<string> {
  const body: unknown = await response.json().catch(() => null);
  const parsed = productionAuthErrorSchema.safeParse(body);
  if (!parsed.success) return `http_${response.status}`;
  return (
    parsed.data.error_code ??
    parsed.data.error ??
    parsed.data.msg ??
    parsed.data.error_description ??
    `http_${response.status}`
  );
}

export function readSupabaseAuthConfiguration(
  environment: Readonly<Record<string, string | undefined>> = process.env,
): SupabaseAuthConfiguration | null {
  const parsed = supabaseAuthEnvironmentSchema.safeParse({
    SUPABASE_ANON_KEY: environment.SUPABASE_ANON_KEY,
    SUPABASE_AUTH_REDIRECT_URL: environment.SUPABASE_AUTH_REDIRECT_URL,
    SUPABASE_URL: environment.SUPABASE_URL,
  });
  if (!parsed.success) return null;
  return {
    anonKey: parsed.data.SUPABASE_ANON_KEY,
    ...(parsed.data.SUPABASE_AUTH_REDIRECT_URL
      ? { redirectUrl: parsed.data.SUPABASE_AUTH_REDIRECT_URL }
      : {}),
    url: normalizedBaseUrl(parsed.data.SUPABASE_URL),
  };
}

export async function signInWithSupabasePassword(
  configuration: SupabaseAuthConfiguration,
  input: ProductionGuardianLogin,
  authFetch: AuthFetch = fetch,
): Promise<SupabaseAuthResult<SupabaseAuthSession>> {
  const credentials = productionGuardianLoginSchema.parse(input);
  try {
    const response = await authFetch(`${configuration.url}/auth/v1/token?grant_type=password`, {
      body: JSON.stringify(credentials),
      headers: authHeaders(configuration),
      method: "POST",
    });
    if (!response.ok) return { code: await errorCode(response), success: false };
    const body: unknown = await response.json();
    const parsed = supabaseAuthSessionSchema.safeParse(body);
    return parsed.success
      ? { data: parsed.data, success: true }
      : { code: "invalid_auth_response", success: false };
  } catch {
    return { code: "auth_unavailable", success: false };
  }
}

export async function refreshSupabaseSession(
  configuration: SupabaseAuthConfiguration,
  refreshToken: string,
  authFetch: AuthFetch = fetch,
): Promise<SupabaseAuthResult<SupabaseAuthSession>> {
  const token = productionAuthTokenSchema.parse(refreshToken);
  try {
    const response = await authFetch(
      `${configuration.url}/auth/v1/token?grant_type=refresh_token`,
      {
        body: JSON.stringify({ refresh_token: token }),
        headers: authHeaders(configuration),
        method: "POST",
      },
    );
    if (!response.ok) return { code: await errorCode(response), success: false };
    const body: unknown = await response.json();
    const parsed = supabaseAuthSessionSchema.safeParse(body);
    return parsed.success
      ? { data: parsed.data, success: true }
      : { code: "invalid_auth_response", success: false };
  } catch {
    return { code: "auth_unavailable", success: false };
  }
}

export async function getSupabaseAuthUser(
  configuration: SupabaseAuthConfiguration,
  accessToken: string,
  authFetch: AuthFetch = fetch,
): Promise<SupabaseAuthResult<SupabaseAuthUser>> {
  try {
    const response = await authFetch(`${configuration.url}/auth/v1/user`, {
      headers: authHeaders(configuration, accessToken),
      method: "GET",
    });
    if (!response.ok) return { code: await errorCode(response), success: false };
    const body: unknown = await response.json();
    const parsed = supabaseAuthUserSchema.safeParse(body);
    return parsed.success
      ? { data: parsed.data, success: true }
      : { code: "invalid_user_response", success: false };
  } catch {
    return { code: "auth_unavailable", success: false };
  }
}

export async function requestSupabasePasswordRecovery(
  configuration: SupabaseAuthConfiguration,
  email: string,
  authFetch: AuthFetch = fetch,
): Promise<SupabaseAuthResult<null>> {
  try {
    const endpoint = new URL(`${configuration.url}/auth/v1/recover`);
    if (configuration.redirectUrl)
      endpoint.searchParams.set("redirect_to", configuration.redirectUrl);
    const response = await authFetch(endpoint, {
      body: JSON.stringify({ email }),
      headers: authHeaders(configuration),
      method: "POST",
    });
    return response.ok
      ? { data: null, success: true }
      : { code: await errorCode(response), success: false };
  } catch {
    return { code: "auth_unavailable", success: false };
  }
}

export async function revokeSupabaseSession(
  configuration: SupabaseAuthConfiguration,
  accessToken: string,
  authFetch: AuthFetch = fetch,
): Promise<void> {
  try {
    await authFetch(`${configuration.url}/auth/v1/logout`, {
      headers: authHeaders(configuration, accessToken),
      method: "POST",
    });
  } catch {
    // Local cookie removal still completes logout when the upstream service is unavailable.
  }
}

export async function updateSupabasePassword(
  configuration: SupabaseAuthConfiguration,
  input: ProductionGuardianPasswordUpdate,
  authFetch: AuthFetch = fetch,
): Promise<SupabaseAuthResult<SupabaseAuthUser>> {
  const parsed = productionGuardianPasswordUpdateSchema.parse(input);
  try {
    const response = await authFetch(`${configuration.url}/auth/v1/user`, {
      body: JSON.stringify({ password: parsed.password }),
      headers: authHeaders(configuration, parsed.accessToken),
      method: "PUT",
    });
    if (!response.ok) return { code: await errorCode(response), success: false };
    const body: unknown = await response.json();
    const user = supabaseAuthUserSchema.safeParse(body);
    return user.success
      ? { data: user.data, success: true }
      : { code: "invalid_user_response", success: false };
  } catch {
    return { code: "auth_unavailable", success: false };
  }
}
