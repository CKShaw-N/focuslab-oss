// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { createGuardianPasswordHash } from "../src/services/identity/guardian-session";
import { guardianPasswordSchema } from "../src/schemas/guardian-session";

// Passwords never appear in the command line or tool output.
async function main() {
  const args = process.argv.slice(2);
  if (args.some((arg) => arg !== "--password-stdin")) throw new Error("Unsupported option");
  let input = "";
  if (args.includes("--password-stdin")) {
    for await (const chunk of process.stdin) input += String(chunk);
  }
  const password = guardianPasswordSchema.parse(
    args.includes("--password-stdin")
      ? input.replace(/[\r\n]+$/, "")
      : `FL-${randomBytes(18).toString("base64url")}`,
  );
  const values: Record<string, string> = {
    FOCUSLAB_ALLOW_LOCAL_GUARDIAN_LOGIN: "true",
    FOCUSLAB_GUARDIAN_PASSWORD_HASH: createGuardianPasswordHash(password),
    FOCUSLAB_GUARDIAN_SESSION_SECRET: randomBytes(32).toString("base64url"),
  };
  const envPath = resolve(".env.local");
  const previous = existsSync(envPath) ? readFileSync(envPath, "utf8") : "";
  const lines = previous.split(/\r?\n/).filter((line) => {
    const key = line.match(/^\s*(?:export\s+)?([A-Z_]+)\s*=/)?.[1];
    return !key || !(key in values);
  });
  // Next.js expands $ in .env files, including quoted values; hashes need escaping.
  const localValues = Object.entries(values).map(
    ([key, value]) => `${key}="${value.replaceAll("$", "\\$")}"`,
  );
  mkdirSync(resolve("outputs"), { recursive: true });
  if (previous)
    writeFileSync(resolve("outputs/guardian-env-backup.txt"), previous, { mode: 0o600 });
  writeFileSync(envPath, `${lines.join("\n").trimEnd()}\n${localValues.join("\n")}\n`, {
    mode: 0o600,
  });
  writeFileSync(
    resolve(".env.guardian-cloud"),
    Object.entries(values)
      .map(([key, value]) => `${key}=${value}`)
      .join("\n") + "\n",
    { mode: 0o600 },
  );
  writeFileSync(
    resolve("outputs/guardian-password.txt"),
    [
      "FocusLab 私密管理凭据 — 请勿上传、提交或分享",
      "",
      `随机管理密码：${password}`,
      "",
      "管理员与家长端共用此密码。登录时邮箱留空。",
      "本机配置已写入 .env.local；开发服务器重启后生效。",
      "线上需在 Vercel 配置 .env.guardian-cloud 中的三项环境变量并重新部署。",
      "以后运行 npm.cmd run guardian:setup 可生成新密码，同时使旧会话失效（线上需同步环境变量并重新部署）。",
      "学习记录仍在当前浏览器，不进行云同步。清理网站数据可能丢失记录。",
      "",
    ].join("\n"),
    { mode: 0o600 },
  );
  process.stdout.write("管理凭据已生成并保存到受 Git 忽略的本机文件；未打印密码、未上传云端。\n");
}
main().catch(() => {
  process.stderr.write("密码配置失败，请检查输入长度（8–128 字符）及文件写入权限。\n");
  process.exitCode = 1;
});
