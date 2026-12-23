// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import packageMetadata from "../../../../package.json";

import { secureJson } from "@/lib/http-security";
import { healthResponseSchema } from "@/schemas/health";

export async function GET() {
  const body = healthResponseSchema.parse({
    service: "focus-learning-platform",
    status: "ok",
    timestamp: new Date().toISOString(),
    version: packageMetadata.version,
  });

  return secureJson(body);
}
