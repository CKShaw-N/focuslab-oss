// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

const idSchema = z.uuid();
const nameSchema = z.string().trim().min(1).max(40);
const profileSchema = z
  .object({
    id: idSchema,
    name: nameSchema,
    archived: z.boolean(),
  })
  .strict();
export const profileRegistrySchema = z
  .object({
    version: z.literal(1),
    revision: z.number().int().min(0).max(Number.MAX_SAFE_INTEGER),
    profiles: z.array(profileSchema).max(20),
  })
  .strict()
  .refine(
    ({ profiles }) =>
      new Set(profiles.map((p) => p.id)).size === profiles.length &&
      new Set(profiles.map((p) => p.name)).size === profiles.length,
  );
export type ProfileRegistry = z.infer<typeof profileRegistrySchema>;

// Pure operations only. Persistence must commit the revision check atomically.
export function readProfileRegistry(raw: string | null): ProfileRegistry {
  return raw === null
    ? { version: 1, revision: 0, profiles: [] }
    : profileRegistrySchema.parse(JSON.parse(raw));
}

type Change =
  | { type: "create"; id: string; name: string }
  | { type: "rename"; id: string; name: string }
  | { type: "archive"; id: string }
  | { type: "restore"; id: string };

export function changeProfile(
  input: ProfileRegistry,
  expectedRevision: number,
  change: Change,
): ProfileRegistry {
  const current = profileRegistrySchema.parse(input);
  if (current.revision !== expectedRevision) throw new Error("档案已变化，请重新读取");
  const id = idSchema.parse(change.id);
  const exists = current.profiles.some((p) => p.id === id);
  if (change.type === "create" ? exists : !exists) throw new Error("档案不存在或编号重复");
  const profiles =
    change.type === "create"
      ? [...current.profiles, { id, name: nameSchema.parse(change.name), archived: false }]
      : current.profiles.map((p) =>
          p.id !== id
            ? p
            : {
                ...p,
                ...(change.type === "rename"
                  ? { name: nameSchema.parse(change.name) }
                  : { archived: change.type === "archive" }),
              },
        );
  return profileRegistrySchema.parse({ ...current, revision: current.revision + 1, profiles });
}

const namespaceSchema = z.enum([
  "schulte-grid",
  "arithmetic",
  "flashcards",
  "number-memory",
  "language-learning",
  "memory-palace",
  "notebook",
  "pomodoro",
]);
export type LearningNamespace = z.infer<typeof namespaceSchema>;

// No fallback to legacy shared storage: missing identity must fail closed.
export function learnerStorageKey(
  registry: ProfileRegistry,
  id: string,
  namespace: LearningNamespace,
) {
  const current = profileRegistrySchema.parse(registry);
  const validId = idSchema.parse(id);
  const profile = current.profiles.find((p) => p.id === validId);
  if (!profile || profile.archived) throw new Error("请选择有效的学习档案");
  return `focuslab.learner.${validId}.${namespaceSchema.parse(namespace)}.v1`;
}
