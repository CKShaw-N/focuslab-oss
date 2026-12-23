// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { mkdir, open, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { z } from "zod";

const budgetSchema = z
  .object({
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    attempts: z.number().int().nonnegative(),
  })
  .strict();
/** Single local host only. Failed attempts count; crash locks fail closed until operator recovery. */
export async function withLocalAiBudget<T>(
  directory: string,
  action: () => Promise<T>,
  now = new Date(),
): Promise<T> {
  await mkdir(directory, { recursive: true });
  const lockPath = join(directory, "generation.lock");
  let lock;
  try {
    lock = await open(lockPath, "wx");
  } catch {
    throw new Error("已有生成请求或本机调用锁需要检查，请稍后重试");
  }
  try {
    const day = now.toISOString().slice(0, 10);
    let used = 0;
    try {
      const value = budgetSchema.parse(
        JSON.parse(await readFile(join(directory, "budget.json"), "utf8")),
      );
      // A clock moving backwards must not reset the quota.
      if (value.day > day) throw new Error("本机日期回退");
      if (value.day === day) used = value.attempts;
    } catch (cause) {
      if (!(cause instanceof Error && "code" in cause && cause.code === "ENOENT"))
        throw new Error("本机调用计数不可用，未调用模型");
    }
    if (used >= 20) throw new Error("已达到本机每日 20 次生成上限");
    const temporary = join(directory, "budget.next.json");
    await writeFile(temporary, JSON.stringify({ day, attempts: used + 1 }), { mode: 0o600 });
    await rename(temporary, join(directory, "budget.json"));
    return await action();
  } finally {
    await lock.close();
    await unlink(lockPath);
  }
}
