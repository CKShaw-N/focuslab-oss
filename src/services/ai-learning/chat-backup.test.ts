// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { exportChatBackup, parseChatBackup } from "./chat-backup";
const message = {
  id: "ca16b36a-5320-443d-a0a0-c655020a5639",
  role: "assistant" as const,
  content: "你好",
};
describe("chat backup", () => {
  it("round trips long structured edits while keeping model messages bounded", () => {
    const content = JSON.stringify({
      kind: "memory-palace",
      title: "路线",
      places: Array.from({ length: 12 }, () => ({
        name: "地点",
        content: "字".repeat(1000),
        association: "联".repeat(1000),
      })),
    });
    expect(content.length).toBeGreaterThan(20000);
    expect(
      parseChatBackup(exportChatBackup([{ ...message, content, edited: true }]))[0]!.content,
    ).toBe(content);
    expect(() => exportChatBackup([{ ...message, content }])).toThrow();
  });
  it("exports only message fields and preserves local-edit markers", () => {
    const input = { ...message, edited: true, key: "secret", endpoint: "private" };
    const raw = exportChatBackup([input]);
    expect(raw).not.toContain("secret");
    expect(raw).not.toContain("private");
    expect(parseChatBackup(raw)).toEqual([{ ...message, edited: true }]);
  });
  it("rejects unexpected credentials, duplicate ids and unsupported roles", () => {
    const valid = JSON.parse(exportChatBackup([message]));
    expect(() => parseChatBackup(JSON.stringify({ ...valid, key: "secret" }))).toThrow();
    expect(() => exportChatBackup([message, message])).toThrow();
    expect(() =>
      parseChatBackup(JSON.stringify({ ...valid, messages: [{ ...message, role: "system" }] })),
    ).toThrow();
    expect(() => exportChatBackup([{ ...message, role: "user", edited: true }])).toThrow();
  });
  it("rejects future versions, invalid text and excessive context", () => {
    expect(() =>
      parseChatBackup('{"format":"focuslab-ai-chat","version":99,"messages":[]}'),
    ).toThrow();
    expect(() => parseChatBackup("broken")).toThrow();
    expect(() => parseChatBackup("x".repeat(2 * 1024 * 1024 + 1))).toThrow();
    expect(() => exportChatBackup([{ ...message, content: "" }])).toThrow();
    const messages = Array.from({ length: 101 }, (_, i) => ({
      ...message,
      id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
      content: "x".repeat(20000),
    }));
    expect(() => exportChatBackup(messages)).toThrow();
  });
});
