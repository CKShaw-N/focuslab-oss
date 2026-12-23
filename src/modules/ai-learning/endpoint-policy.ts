// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

/** Configuration checks only. This module does not fetch, resolve DNS, or accept browser URLs. */
export function validateModelEndpoint(
  address: string,
  location: "cloud" | "local",
  runtime: "cloud-server" | "local-host",
  approvedCloudOrigins: readonly string[],
): string {
  const url = new URL(address);
  if (url.username || url.password || url.search || url.hash)
    throw new Error("模型地址不能包含账号、查询参数或片段");
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (location === "local") {
    if (runtime !== "local-host") throw new Error("本地模型仅限本机运行版");
    if (!loopback || !["http:", "https:"].includes(url.protocol))
      throw new Error("本地模型仅允许回环地址，不允许局域网或公网地址");
  } else {
    // A deployment-owned exact-origin allowlist, not a suffix or request-supplied list.
    if (url.protocol !== "https:" || loopback || !approvedCloudOrigins.includes(url.origin))
      throw new Error("云端模型地址未被批准");
  }
  return url.href;
}
