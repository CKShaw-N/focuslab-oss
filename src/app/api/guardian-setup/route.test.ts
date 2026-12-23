// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { existsSync, mkdtempSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { clearGuardianSetupCode } from "@/services/identity/guardian-local-credentials";

import { POST as login } from "../guardian-session/route";
import { GET, POST } from "./route";

const password = "family-guardian-password";

function post(url: string, body: unknown) {
  return new Request(url, {
    body: JSON.stringify(body),
    headers: { "content-type": "application/json" },
    method: "POST",
  });
}

describe("first-time guardian setup API", () => {
  let dataDir: string;
  let printed: string[];

  beforeEach(() => {
    dataDir = mkdtempSync(join(tmpdir(), "focuslab-setup-"));
    vi.stubEnv("FOCUSLAB_DATA_DIR", dataDir);
    vi.stubEnv("FOCUSLAB_GUARDIAN_PASSWORD_HASH", "");
    vi.stubEnv("FOCUSLAB_GUARDIAN_SESSION_SECRET", "");
    vi.stubEnv("FOCUSLAB_ALLOW_LOCAL_GUARDIAN_LOGIN", "true");
    clearGuardianSetupCode();
    printed = [];
    vi.spyOn(console, "info").mockImplementation((line: unknown) => {
      printed.push(String(line));
    });
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
    clearGuardianSetupCode();
    rmSync(dataDir, { force: true, recursive: true });
  });

  function printedCode(): string {
    const match = printed.join("\n").match(/监护密码设置码：(\d{6})/u);
    if (!match?.[1]) throw new Error("no setup code printed");
    return match[1];
  }

  it("sets the password once with the code from the server window, then signs the parent in", async () => {
    const status = await GET();
    expect(await status.json()).toEqual({ status: "needed" });
    const code = printedCode();

    const wrongCode = code === "000000" ? "111111" : "000000";
    const rejected = await POST(
      post("http://localhost/api/guardian-setup", { code: wrongCode, password }),
    );
    expect(rejected.status).toBe(403);

    const accepted = await POST(post("http://localhost/api/guardian-setup", { code, password }));
    expect(accepted.status).toBe(200);
    expect(accepted.headers.get("set-cookie")).toContain("HttpOnly");

    const file = join(dataDir, "guardian.json");
    expect(existsSync(file)).toBe(true);
    if (process.platform !== "win32") expect(statSync(file).mode & 0o777).toBe(0o600);

    expect(await (await GET()).json()).toEqual({ status: "done" });
    const again = await POST(post("http://localhost/api/guardian-setup", { code, password }));
    expect(again.status).toBe(409);

    const signIn = await login(post("http://localhost/api/guardian-session", { password }));
    expect(signIn.status).toBe(200);
  });

  it("replaces the code after five wrong tries", async () => {
    await GET();
    const first = printedCode();
    const wrong = first === "123456" ? "654321" : "123456";
    for (let attempt = 0; attempt < 5; attempt += 1) {
      await POST(post("http://localhost/api/guardian-setup", { code: wrong, password }));
    }
    const codes = [...printed.join("\n").matchAll(/监护密码设置码：(\d{6})/gu)];
    expect(codes).toHaveLength(2);
    const stale = await POST(
      post("http://localhost/api/guardian-setup", { code: first, password }),
    );
    // The old code may collide with the new one only by chance.
    if (codes[1]?.[1] !== first) expect(stale.status).toBe(403);
  });

  it("stays closed where server settings or real accounts are used", async () => {
    vi.stubEnv("FOCUSLAB_ALLOW_LOCAL_GUARDIAN_LOGIN", "false");
    expect(await (await GET()).json()).toEqual({ status: "unavailable" });
    const response = await POST(
      post("http://localhost/api/guardian-setup", { code: "123456", password }),
    );
    expect(response.status).toBe(403);
    expect(printed).toHaveLength(0);
  });

  it("rejects a short password or a code that is not six digits", async () => {
    const response = await POST(
      post("http://localhost/api/guardian-setup", { code: "12ab", password: "short" }),
    );
    expect(response.status).toBe(400);
  });
});
