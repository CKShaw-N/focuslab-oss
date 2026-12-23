// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { secureJson } from "@/lib/http-security";

export const ANDROID_DEFAULT_PACKAGE = "io.github.ckshawn.focuslab";

const fingerprintPattern = /^([0-9A-F]{2}:){31}[0-9A-F]{2}$/;
const packagePattern = /^[a-zA-Z][a-zA-Z0-9_]*(\.[a-zA-Z][a-zA-Z0-9_]*)+$/;

export function readAndroidAssetLinks(env: Readonly<Record<string, string | undefined>>) {
  const packageName = env.FOCUSLAB_ANDROID_PACKAGE?.trim() || ANDROID_DEFAULT_PACKAGE;
  const fingerprints = (env.FOCUSLAB_ANDROID_CERT_SHA256 ?? "")
    .split(",")
    .map((value) => value.trim().toUpperCase())
    .filter((value) => fingerprintPattern.test(value));

  if (!packagePattern.test(packageName) || fingerprints.length === 0) return null;

  return [
    {
      relation: ["delegate_permission/common.handle_all_urls"],
      target: {
        namespace: "android_app",
        package_name: packageName,
        sha256_cert_fingerprints: fingerprints,
      },
    },
  ];
}

// Served at /.well-known/assetlinks.json (see next.config.ts) so the Android app
// can open this site full screen without a browser address bar.
export function GET() {
  const statements = readAndroidAssetLinks(process.env);
  if (!statements)
    return secureJson({ error: "Android app links are not configured." }, { status: 404 });
  return secureJson(statements);
}
