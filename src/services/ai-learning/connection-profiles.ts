// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";
import { chatEndpoint, chatProtocolSchema, geminiModelName } from "./direct-chat";

export const CONNECTION_PROFILES_KEY = "focuslab.ai-connections.v1";
const settingsSchema = z
  .object({
    name: z.string().trim().min(1).max(60),
    endpoint: z.string().trim().min(1).max(2048),
    model: z.string().trim().min(1).max(200),
    protocol: chatProtocolSchema,
  })
  .strict()
  .superRefine((value, context) => {
    try {
      chatEndpoint(value.endpoint, "http:", value.protocol);
      if (value.protocol === "gemini") geminiModelName(value.model);
    } catch {
      context.addIssue({ code: "custom", message: "连接地址无效" });
    }
  });
const profileSchema = settingsSchema.safeExtend({ id: z.uuid() });
export type ConnectionProfile = z.infer<typeof profileSchema>;
const envelopeSchema = z
  .object({ version: z.literal(1), profiles: z.array(profileSchema).max(20) })
  .strict()
  .refine(
    ({ profiles }) =>
      new Set(profiles.map((profile) => profile.id)).size === profiles.length &&
      new Set(profiles.map((profile) => profile.name)).size === profiles.length,
  );
type Store = Pick<Storage, "getItem" | "setItem">;
function parse(raw: string | null) {
  return raw === null
    ? { version: 1 as const, profiles: [] as ConnectionProfile[] }
    : envelopeSchema.parse(JSON.parse(raw));
}
export function loadConnectionProfiles(store: Store) {
  return parse(store.getItem(CONNECTION_PROFILES_KEY)).profiles;
}
function write(store: Store, raw: string | null, profiles: ConnectionProfile[]) {
  const next = envelopeSchema.parse({ version: 1, profiles });
  if (store.getItem(CONNECTION_PROFILES_KEY) !== raw)
    throw new Error("连接列表已变化，请刷新后重试");
  store.setItem(CONNECTION_PROFILES_KEY, JSON.stringify(next));
  return next.profiles;
}
export function saveConnectionProfile(store: Store, input: unknown, pageProtocol: string) {
  const settings = settingsSchema.parse(input);
  chatEndpoint(settings.endpoint, pageProtocol, settings.protocol);
  const raw = store.getItem(CONNECTION_PROFILES_KEY);
  const profiles = parse(raw).profiles;
  if (profiles.some((profile) => profile.name === settings.name)) throw new Error("名称已使用");
  return write(store, raw, [...profiles, { ...settings, id: crypto.randomUUID() }]);
}
export function deleteConnectionProfile(store: Store, expected: ConnectionProfile) {
  const raw = store.getItem(CONNECTION_PROFILES_KEY);
  const profiles = parse(raw).profiles;
  const current = profiles.find((profile) => profile.id === expected.id);
  if (!current || JSON.stringify(current) !== JSON.stringify(profileSchema.parse(expected)))
    throw new Error("连接已变化，请刷新后重试");
  return write(
    store,
    raw,
    profiles.filter((profile) => profile.id !== expected.id),
  );
}
