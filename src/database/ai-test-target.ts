// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

/** Dedicated opt-in local test database only; never read the application's DATABASE_URL. */
export function validateAiTestDatabaseUrl(value: string | undefined): string {
  if (!value)
    throw new Error("请设置 AI_TEST_DATABASE_URL，必须指向本机 focuslab_ai_test 专用测试库");
  const url = new URL(value);
  if (
    !["postgres:", "postgresql:"].includes(url.protocol) ||
    !["127.0.0.1", "localhost", "[::1]"].includes(url.hostname) ||
    url.pathname !== "/focuslab_ai_test" ||
    url.search ||
    url.hash
  )
    throw new Error(
      "AI 数据库验收仅接受本机 focuslab_ai_test 测试库，不能使用生产库或额外连接参数",
    );
  if (url.hostname === "localhost") url.hostname = "127.0.0.1";
  return url.href;
}
