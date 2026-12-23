// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

import { disconnectPrismaClient, getPrismaClient } from "../src/database/prisma-client";

const argumentsSchema = z.tuple([
  z.string().uuid("内部用户 ID 必须是 UUID"),
  z.string().uuid("Supabase Auth 用户 ID 必须是 UUID"),
]);

async function main(): Promise<void> {
  const parsed = argumentsSchema.safeParse(process.argv.slice(2));
  if (!parsed.success) {
    throw new Error(
      "用法：npm run guardian:link-account -- <内部用户ID> <Supabase-Auth用户ID>",
    );
  }

  const [internalUserId, authUserId] = parsed.data;
  const prisma = getPrismaClient();
  const account = await prisma.user.findUnique({
    select: { authUserId: true, id: true, role: true, status: true },
    where: { id: internalUserId },
  });

  if (!account || account.status !== "ACTIVE" || !["ADMIN", "PARENT"].includes(account.role)) {
    throw new Error("目标必须是现有且启用的家长或管理员账户");
  }

  const conflict = await prisma.user.findUnique({
    select: { id: true },
    where: { authUserId },
  });
  if (conflict && conflict.id !== internalUserId) {
    throw new Error("这个 Supabase Auth 用户已经关联到另一个内部账户");
  }

  await prisma.user.update({
    data: { authUserId },
    where: { id: internalUserId },
  });
  process.stdout.write(`账户绑定完成：${internalUserId} -> ${authUserId}\n`);
}

void main()
  .catch((error: unknown) => {
    process.stderr.write(`${error instanceof Error ? error.message : "账户绑定失败"}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await disconnectPrismaClient();
  });
