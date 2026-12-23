// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

const nodeEnvironmentSchema = z.enum(["development", "test", "production"]);

export interface SecurityHeader {
  readonly key: string;
  readonly value: string;
}

/**
 * The street-map memory palace searches place names with OpenStreetMap's Nominatim and loads
 * its vector map from OpenFreeMap (or the providers in NEXT_PUBLIC_*). Only those origins are
 * added for normal pages.
 */
function httpsOrigin(value: string | undefined, fallback: string): string {
  try {
    const url = new URL(value || fallback);
    return url.protocol === "https:" ? url.origin : fallback;
  } catch {
    return fallback;
  }
}
/** The geocoder plus the vector map style server (OpenFreeMap by default), which MapLibre fetches. */
function mapOrigins(): string {
  const geocoder = httpsOrigin(
    process.env.NEXT_PUBLIC_GEOCODER_URL,
    "https://nominatim.openstreetmap.org",
  );
  const style = process.env.NEXT_PUBLIC_MAP_STYLE_URL;
  if (style === "none") return geocoder;
  return `${geocoder} ${httpsOrigin(style, "https://tiles.openfreemap.org")}`;
}

export function createSecurityHeaders(
  nodeEnvironmentInput: unknown,
  directChat = false,
): readonly SecurityHeader[] {
  const parsedEnvironment = nodeEnvironmentSchema.safeParse(nodeEnvironmentInput);
  const nodeEnvironment = parsedEnvironment.success ? parsedEnvironment.data : "production";
  const developmentScriptSource = nodeEnvironment === "development" ? " 'unsafe-eval'" : "";
  const upgradeInsecureRequests =
    nodeEnvironment === "production" ? "; upgrade-insecure-requests" : "";
  const contentSecurityPolicy =
    [
      "default-src 'self'",
      `script-src 'self' 'unsafe-inline'${developmentScriptSource}`,
      "style-src 'self' 'unsafe-inline'",
      "font-src 'self' data:",
      "img-src 'self' data: https:",
      directChat
        ? `connect-src 'self' https:${nodeEnvironment === "development" ? " http://localhost:* http://127.0.0.1:* http://[::1]:*" : ""}`
        : `connect-src 'self' ${mapOrigins()}`,
      // Film-clip listening streams openly licensed clips from Wikimedia Commons.
      "media-src 'self' https://upload.wikimedia.org",
      "worker-src 'self' blob:",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ].join("; ") + upgradeInsecureRequests;

  const headers: SecurityHeader[] = [
    { key: "Content-Security-Policy", value: contentSecurityPolicy },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
    { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
    { key: "Referrer-Policy", value: "no-referrer" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "X-Frame-Options", value: "DENY" },
  ];

  if (nodeEnvironment === "production") {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=31536000; includeSubDomains",
    });
  }

  return Object.freeze(headers);
}
