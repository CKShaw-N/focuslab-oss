import { z } from "zod";

const nodeEnvironmentSchema = z.enum(["development", "test", "production"]);

export interface SecurityHeader {
  readonly key: string;
  readonly value: string;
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
      "style-src 'self' 'unsafe-inline' https://cdn.jsdelivr.net",
      "font-src 'self' data: https://cdn.jsdelivr.net",
      "img-src 'self' data: https:",
      directChat
        ? `connect-src 'self' https:${nodeEnvironment === "development" ? " http://localhost:* http://127.0.0.1:* http://[::1]:*" : ""}`
        : "connect-src 'self'",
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
