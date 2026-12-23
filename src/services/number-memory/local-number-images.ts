// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { learnerStorageKey, type ProfileRegistry } from "@/modules/learner-profiles/profiles";
export type NumberImageScope = { readonly registry: ProfileRegistry; readonly id: string };
export function numberImageDatabase(scope?: NumberImageScope): string {
  return scope === undefined
    ? "focuslab.personal"
    : `${learnerStorageKey(scope.registry, scope.id, "number-memory")}.images`;
}
const STORE = "codeImages";
export const NUMBER_IMAGES_CHANGED = "focuslab:number-images-changed";
const INPUT_LIMIT = 5 * 1024 * 1024;
const OUTPUT_LIMIT = 1024 * 1024;
const imageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);

function key(number: number): string {
  if (!Number.isInteger(number) || number < 0 || number > 99) throw new Error("数字编码无效");
  return `local-default:${number}`;
}

function openDatabase(scope?: NumberImageScope): Promise<IDBDatabase> {
  const databaseName = numberImageDatabase(scope);
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("当前浏览器不支持本地图片存储"));
      return;
    }
    const request = indexedDB.open(databaseName, 1);
    let settled = false;
    request.onupgradeneeded = () => {
      if (!request.result.objectStoreNames.contains(STORE)) request.result.createObjectStore(STORE);
    };
    request.onerror = () => reject(new Error("无法打开本地图片存储，请检查浏览器存储权限"));
    request.onblocked = () => {
      settled = true;
      reject(new Error("存储升级被其他页面阻止，请关闭其他训练页面后重试"));
    };
    request.onsuccess = () => {
      const database = request.result;
      if (settled) {
        database.close();
        return;
      }
      database.onversionchange = () => database.close();
      resolve(database);
    };
  });
}

export async function readNumberImage(
  number: number,
  scope?: NumberImageScope,
): Promise<Blob | null> {
  const id = key(number);
  const database = await openDatabase(scope);
  try {
    return await new Promise<Blob | null>((resolve, reject) => {
      const request = database.transaction(STORE).objectStore(STORE).get(id);
      request.onerror = () => reject(new Error("无法读取本地图片"));
      request.onsuccess = () => {
        const blob: unknown = request.result?.blob;
        if (request.result === undefined) resolve(null);
        else if (blob instanceof Blob && imageTypes.has(blob.type) && blob.size <= OUTPUT_LIMIT)
          resolve(blob);
        else reject(new Error("本地图片格式损坏，原数据已保留"));
      };
    });
  } finally {
    database.close();
  }
}

export async function writeNumberImage(
  number: number,
  blob: Blob | null,
  scope?: NumberImageScope,
): Promise<void> {
  const id = key(number);
  if (blob && (!imageTypes.has(blob.type) || blob.size === 0 || blob.size > OUTPUT_LIMIT)) {
    throw new Error("图片类型或保存大小不符合要求");
  }
  const database = await openDatabase(scope);
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE, "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onabort = () =>
        reject(new Error("图片保存失败，原图片仍保留；请检查可用存储空间"));
      transaction.onerror = () => {
        /* The transaction abort reports the error. */
      };
      try {
        const store = transaction.objectStore(STORE);
        if (blob)
          store.put(
            {
              schemaVersion: 1,
              workspaceId: "local-default",
              number,
              blob,
              updatedAt: new Date().toISOString(),
            },
            id,
          );
        else store.delete(id);
      } catch {
        transaction.abort();
      }
    });
  } finally {
    database.close();
  }
  window.dispatchEvent(new Event(NUMBER_IMAGES_CHANGED));
}

export async function prepareNumberImage(file: File): Promise<Blob> {
  if (!imageTypes.has(file.type)) throw new Error("仅支持 JPEG、PNG、WebP 图片");
  if (file.size === 0 || file.size > INPUT_LIMIT) throw new Error("请选择不超过 5 MiB 的非空图片");
  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("图片无法解码，请选择有效图片");
  }
  try {
    if (bitmap.width * bitmap.height > 40_000_000) throw new Error("图片像素过大，请先缩小图片");
    const scale = Math.min(1, 1024 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(bitmap.width * scale));
    canvas.height = Math.max(1, Math.round(bitmap.height * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("浏览器无法处理图片");
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/webp", 0.82),
    );
    if (!blob || blob.size > OUTPUT_LIMIT || !imageTypes.has(blob.type))
      throw new Error("处理后图片仍过大，请选择更小的图片");
    return blob;
  } finally {
    bitmap.close();
  }
}

export async function importNumberImages(
  images: readonly { number: number; blob: Blob }[],
  replace: boolean,
  scope?: NumberImageScope,
): Promise<void> {
  for (const image of images) {
    key(image.number);
    if (!imageTypes.has(image.blob.type) || !image.blob.size || image.blob.size > OUTPUT_LIMIT)
      throw new Error("备份图片无效");
  }
  const database = await openDatabase(scope);
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = database.transaction(STORE, "readwrite");
      transaction.oncomplete = () => resolve();
      transaction.onabort = () => reject(new Error("图片恢复失败；本批图片已回滚，原图片保留"));
      transaction.onerror = () => {};
      const store = transaction.objectStore(STORE);
      const put = (image: { number: number; blob: Blob }) => {
        try {
          store.put(
            {
              schemaVersion: 1,
              workspaceId: "local-default",
              ...image,
              updatedAt: new Date().toISOString(),
            },
            key(image.number),
          );
        } catch {
          transaction.abort();
        }
      };
      try {
        for (const image of images) {
          if (replace) put(image);
          else {
            const request = store.get(key(image.number));
            request.onsuccess = () => {
              if (request.result === undefined) put(image);
            };
          }
        }
      } catch {
        transaction.abort();
      }
    });
  } finally {
    database.close();
  }
  window.dispatchEvent(new Event(NUMBER_IMAGES_CHANGED));
}
