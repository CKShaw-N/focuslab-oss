// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";
import { numberCodeExportBundleSchema } from "@/modules/number-memory";
import { readNumberImage, type NumberImageScope } from "./local-number-images";

export const BACKUP_LIMIT = 50 * 1024 * 1024;
const attachmentSchema = z
  .object({
    number: z.number().int().min(0).max(99),
    type: z.enum(["image/png", "image/jpeg", "image/webp"]),
    size: z
      .number()
      .int()
      .positive()
      .max(1024 * 1024),
    sha256: z.string().regex(/^[a-f0-9]{64}$/),
    data: z
      .string()
      .min(4)
      .max(1_398_104)
      .regex(/^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/),
  })
  .strict();
export const numberImageBackupSchema = z
  .object({
    format: z.literal("focuslab-number-images-backup"),
    formatVersion: z.literal(1),
    exportedAt: z.iso.datetime(),
    codes: numberCodeExportBundleSchema,
    images: z.array(attachmentSchema).max(100),
  })
  .strict()
  .refine(
    (value) => new Set(value.images.map((image) => image.number)).size === value.images.length,
    "图片数字编号重复",
  );

export function parseNumberImageBackup(text: string) {
  if (new TextEncoder().encode(text).byteLength > BACKUP_LIMIT)
    throw new Error("备份超过 50 MiB，请分开迁移");
  return numberImageBackupSchema.parse(JSON.parse(text));
}

async function digest(blob: Blob) {
  const bytes = await crypto.subtle.digest("SHA-256", await blob.arrayBuffer());
  return Array.from(new Uint8Array(bytes), (value) => value.toString(16).padStart(2, "0")).join("");
}

export async function createNumberImageBackup(
  codesJson: string,
  scope?: NumberImageScope,
): Promise<string> {
  const codes = numberCodeExportBundleSchema.parse(JSON.parse(codesJson));
  const images: z.infer<typeof attachmentSchema>[] = [];
  let size = new TextEncoder().encode(codesJson).byteLength;
  for (let number = 0; number < 100; number++) {
    const blob = await readNumberImage(number, scope);
    if (!blob) continue;
    const encoded = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("图片备份读取失败"));
      reader.onload = () => resolve(String(reader.result).split(",")[1] ?? "");
      reader.readAsDataURL(blob);
    });
    size += encoded.length + 300;
    if (size > BACKUP_LIMIT)
      throw new Error("图片备份超过 50 MiB，未生成不完整备份；请减少图片后重试");
    images.push({
      number,
      type: blob.type as z.infer<typeof attachmentSchema>["type"],
      size: blob.size,
      sha256: await digest(blob),
      data: encoded,
    });
  }
  const text = JSON.stringify({
    format: "focuslab-number-images-backup",
    formatVersion: 1,
    exportedAt: new Date().toISOString(),
    codes,
    images,
  });
  parseNumberImageBackup(text);
  return text;
}

export async function validateNumberImageBackup(text: string) {
  const backup = parseNumberImageBackup(text);
  const images: { number: number; blob: Blob }[] = [];
  for (const image of backup.images) {
    const bytes = Uint8Array.from(atob(image.data), (char) => char.charCodeAt(0));
    const blob = new Blob([bytes], { type: image.type });
    if (blob.size !== image.size || (await digest(blob)) !== image.sha256)
      throw new Error("图片大小或校验摘要不一致，尚未修改本地数据");
    let bitmap: ImageBitmap;
    try {
      bitmap = await createImageBitmap(blob);
    } catch {
      throw new Error("备份包含无法解码的图片，尚未修改本地数据");
    }
    const valid = bitmap.width <= 1024 && bitmap.height <= 1024;
    bitmap.close();
    if (!valid) throw new Error("备份图片尺寸超过 1024 像素");
    images.push({ number: image.number, blob });
  }
  return { backup, images };
}
