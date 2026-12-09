import { z } from "zod";
export const palaceSchema = z
  .object({
    id: z.uuid(),
    revision: z.number().int().nonnegative(),
    title: z.string().trim().min(1).max(80),
    places: z
      .array(
        z
          .object({
            name: z.string().trim().min(1).max(60),
            content: z.string().trim().min(1).max(1000),
            association: z.string().trim().max(1000),
          })
          .strict(),
      )
      .min(2)
      .max(12),
  })
  .strict();
export type Palace = z.infer<typeof palaceSchema>;
export const palaceReplySchema = palaceSchema
  .pick({ title: true, places: true })
  .extend({
    kind: z.literal("memory-palace"),
  })
  .strict();
export function parsePalaceReply(text: string) {
  if (text.length > 40000) throw new Error("内容过长");
  const raw = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  return palaceReplySchema.parse(JSON.parse(raw));
}
const recordSchema = z
  .object({
    id: z.uuid(),
    palaceId: z.uuid(),
    title: z.string().max(80),
    completedAt: z.iso.datetime(),
    seconds: z.number().int().min(0).max(86400),
    recalled: z.array(z.boolean()).min(2).max(12),
  })
  .strict();
export type PalaceRecord = z.infer<typeof recordSchema>;
export const palaceDataSchema = z
  .object({
    schemaVersion: z.literal(1),
    palaces: z.array(palaceSchema).max(30),
    records: z.array(recordSchema).max(500),
  })
  .strict()
  .refine(
    (d) =>
      new Set(d.palaces.map((p) => p.id)).size === d.palaces.length &&
      new Set(d.records.map((r) => r.id)).size === d.records.length,
  );
export type PalaceData = z.infer<typeof palaceDataSchema>;
export const PALACE_KEY = "focuslab.memory-palace.v1";
type Store = Pick<Storage, "getItem" | "setItem">;
export function loadPalaces(store: Store): PalaceData {
  const raw = store.getItem(PALACE_KEY);
  return raw === null
    ? { schemaVersion: 1, palaces: [], records: [] }
    : palaceDataSchema.parse(JSON.parse(raw));
}
function update(store: Store, change: (data: PalaceData) => PalaceData) {
  const before = store.getItem(PALACE_KEY);
  const next = palaceDataSchema.parse(change(loadPalaces(store)));
  if (store.getItem(PALACE_KEY) !== before) throw new Error("数据已在另一页面改变");
  store.setItem(PALACE_KEY, JSON.stringify(next));
  return next;
}
export function savePalace(store: Store, input: Palace) {
  const palace = palaceSchema.parse(input);
  return update(store, (data) => {
    const previous = data.palaces.find((p) => p.id === palace.id);
    if ((previous?.revision ?? 0) !== palace.revision)
      throw new Error("宫殿已改变，当前编辑仍保留");
    const saved = { ...palace, revision: palace.revision + 1 };
    return {
      ...data,
      palaces: previous
        ? data.palaces.map((p) => (p.id === saved.id ? saved : p))
        : [...data.palaces, saved],
    };
  });
}
export function importPalaceReply(store: Store, responseId: string, text: string) {
  const content = parsePalaceReply(text);
  const palace = palaceSchema.parse({
    id: z.uuid().parse(responseId),
    revision: 1,
    title: content.title,
    places: content.places,
  });
  return update(store, (data) => {
    const previous = data.palaces.find((p) => p.id === palace.id);
    if (previous) {
      if (JSON.stringify(previous) !== JSON.stringify(palace))
        throw new Error("同编号宫殿已修改，请保留本地内容");
      return data;
    }
    return { ...data, palaces: [...data.palaces, palace] };
  });
}
export function savePalaceRecord(store: Store, input: PalaceRecord) {
  const record = recordSchema.parse(input);
  return update(store, (data) => {
    const previous = data.records.find((r) => r.id === record.id);
    if (previous && JSON.stringify(previous) !== JSON.stringify(record))
      throw new Error("成绩编号冲突");
    return previous ? data : { ...data, records: [...data.records, record] };
  });
}
export function deletePalace(store: Store, expected: Palace) {
  const valid = palaceSchema.parse(expected);
  return update(store, (data) => {
    const current = data.palaces.find((p) => p.id === valid.id);
    if (!current || JSON.stringify(current) !== JSON.stringify(valid))
      throw new Error("宫殿已改变，请重新加载后确认");
    return { ...data, palaces: data.palaces.filter((p) => p.id !== valid.id) };
  });
}
export const PALACE_BACKUP_LIMIT = 8 * 1024 * 1024;
export function exportPalaces(data: PalaceData) {
  const text = JSON.stringify(
    { format: "focuslab-memory-palace", version: 1, data: palaceDataSchema.parse(data) },
    null,
    2,
  );
  if (new TextEncoder().encode(text).length > PALACE_BACKUP_LIMIT) throw new Error("备份超过8MB");
  return text;
}
export function parsePalaceBackup(text: string) {
  if (new TextEncoder().encode(text).length > PALACE_BACKUP_LIMIT) throw new Error("备份超过8MB");
  return z
    .object({
      format: z.literal("focuslab-memory-palace"),
      version: z.literal(1),
      data: palaceDataSchema,
    })
    .strict()
    .parse(JSON.parse(text)).data;
}
export function mergePalaces(store: Store, incoming: PalaceData) {
  const valid = palaceDataSchema.parse(incoming);
  return update(store, (current) => ({
    schemaVersion: 1,
    palaces: [
      ...current.palaces,
      ...valid.palaces.filter((p) => !current.palaces.some((existing) => existing.id === p.id)),
    ],
    records: [
      ...current.records,
      ...valid.records.filter((r) => !current.records.some((existing) => existing.id === r.id)),
    ],
  }));
}
