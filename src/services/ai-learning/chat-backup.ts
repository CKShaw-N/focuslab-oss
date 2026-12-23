// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";
export const MAX_CHAT_BACKUP_BYTES = 2 * 1024 * 1024;
const messageSchema = z
  .object({
    id: z.uuid(),
    role: z.enum(["user", "assistant"]),
    content: z.string().min(1).max(96000),
    edited: z.boolean().optional(),
  })
  .strict()
  .refine((message) => !message.edited || message.role === "assistant")
  .refine((message) => message.edited || message.content.length <= 20000);
export type BackupChatMessage = z.infer<typeof messageSchema>;
const messagesSchema = z
  .array(messageSchema)
  .min(1)
  .max(100)
  .superRefine((messages, context) => {
    if (new Set(messages.map((message) => message.id)).size !== messages.length)
      context.addIssue({ code: "custom", message: "消息编号重复" });
  });
const backupSchema = z
  .object({
    format: z.literal("focuslab-ai-chat"),
    version: z.literal(1),
    messages: messagesSchema,
  })
  .strict();
export function exportChatBackup(messages: BackupChatMessage[]) {
  // Only explicitly selected message fields are exported; connection settings never enter the file.
  const selected = messages.map(({ id, role, content, edited }) => ({
    id,
    role,
    content,
    ...(edited === undefined ? {} : { edited }),
  }));
  const raw = JSON.stringify(
    backupSchema.parse({ format: "focuslab-ai-chat", version: 1, messages: selected }),
    null,
    2,
  );
  if (new TextEncoder().encode(raw).length > MAX_CHAT_BACKUP_BYTES) throw new Error("备份过大");
  return raw;
}
export function parseChatBackup(raw: string) {
  if (new TextEncoder().encode(raw).length > MAX_CHAT_BACKUP_BYTES) throw new Error("备份过大");
  return backupSchema.parse(JSON.parse(raw)).messages;
}
