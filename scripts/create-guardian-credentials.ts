// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { randomBytes } from "node:crypto";

import { guardianPasswordSchema } from "../src/schemas/guardian-session";
import { createGuardianPasswordHash } from "../src/services/identity/guardian-session";

const requestedPassword = process.argv[2];
const parsedPassword = guardianPasswordSchema.safeParse(requestedPassword);

if (requestedPassword !== undefined && !parsedPassword.success) {
  process.stderr.write("新密码必须包含 8 至 128 个字符。\n");
  process.exitCode = 1;
} else {
  const password = parsedPassword.success
    ? parsedPassword.data
    : `FL-${randomBytes(12).toString("base64url")}`;
  const passwordHash = createGuardianPasswordHash(password);
  const sessionSecret = randomBytes(32).toString("base64url");

  process.stdout.write(
    [
      "请将下面两项复制到 .env，并妥善保存一次性显示的监护人密码。",
      "",
      `监护人密码：${password}`,
      `FOCUSLAB_GUARDIAN_PASSWORD_HASH=\"${passwordHash}\"`,
      `FOCUSLAB_GUARDIAN_SESSION_SECRET=\"${sessionSecret}\"`,
      "",
    ].join("\n"),
  );
}
