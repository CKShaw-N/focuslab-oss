// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { NextResponse } from "next/server";
import type { z } from "zod";

const jsonContentTypePattern = /^application\/json(?:\s*;\s*charset=[a-z0-9-]+)?$/iu;
const trustedFetchSites = new Set(["same-origin", "same-site", "none"]);

export interface ValidatedJsonResult<Data> {
  readonly success: true;
  readonly data: Data;
}

export interface InvalidJsonResult {
  readonly success: false;
  readonly error: string;
  readonly status: 400 | 403 | 413 | 415;
}

export type JsonRequestResult<Data> = ValidatedJsonResult<Data> | InvalidJsonResult;

export function secureJson(body: unknown, init?: { readonly status?: number }): NextResponse {
  const response = NextResponse.json(body, init);
  response.headers.set("cache-control", "no-store");
  response.headers.set("x-content-type-options", "nosniff");
  return response;
}

export async function readValidatedJson<Schema extends z.ZodType>(
  request: Request,
  schema: Schema,
  maxBytes: number,
): Promise<JsonRequestResult<z.output<Schema>>> {
  if (!isTrustedMutationRequest(request)) {
    return { success: false, error: "请求来源无效", status: 403 };
  }

  const contentType = request.headers.get("content-type")?.trim() ?? "";
  if (!jsonContentTypePattern.test(contentType)) {
    return { success: false, error: "请求必须使用 JSON", status: 415 };
  }

  const declaredLength = request.headers.get("content-length");
  if (declaredLength !== null) {
    const parsedLength = Number(declaredLength);
    if (!Number.isSafeInteger(parsedLength) || parsedLength < 0) {
      return { success: false, error: "请求长度无效", status: 400 };
    }
    if (parsedLength > maxBytes) {
      return { success: false, error: "请求内容过大", status: 413 };
    }
  }

  let text: string;
  try {
    text = await request.text();
  } catch {
    return { success: false, error: "无法读取请求内容", status: 400 };
  }

  if (new TextEncoder().encode(text).byteLength > maxBytes) {
    return { success: false, error: "请求内容过大", status: 413 };
  }

  let body: unknown;
  try {
    body = JSON.parse(text) as unknown;
  } catch {
    return { success: false, error: "JSON 格式无效", status: 400 };
  }

  const parsed = schema.safeParse(body);
  if (!parsed.success) {
    return { success: false, error: "请求内容无效", status: 400 };
  }

  return { success: true, data: parsed.data };
}

export function isTrustedMutationRequest(request: Request): boolean {
  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite !== null && !trustedFetchSites.has(fetchSite.toLowerCase())) return false;

  const origin = request.headers.get("origin");
  if (origin === null) return true;

  try {
    return new URL(origin).origin === new URL(request.url).origin;
  } catch {
    return false;
  }
}
