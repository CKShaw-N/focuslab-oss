// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";
import { generatedContentSchema } from "@/modules/ai-learning/contracts";
import type {
  ReviewedDraftCommit,
  ReviewedDraftStore,
} from "@/modules/ai-learning/review-workflow";

export const savedLearningDraftSchema = z
  .object({
    draftId: z.string().uuid(),
    revision: z.number().int().nonnegative(),
    content: generatedContentSchema,
    savedAt: z.string().datetime(),
  })
  .strict();
export type SavedLearningDraft = z.infer<typeof savedLearningDraftSchema>;

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    let blocked = false;
    const request = indexedDB.open("focuslab.ai-learning", 1);
    request.onupgradeneeded = () =>
      request.result.createObjectStore("drafts", { keyPath: "draftId" });
    request.onerror = () => reject(new Error("无法打开 AI 学习库"));
    request.onblocked = () => {
      blocked = true;
      reject(new Error("请关闭其他学习库页面后重试"));
    };
    request.onsuccess = () => {
      if (blocked) {
        request.result.close();
        return;
      }
      request.result.onversionchange = () => request.result.close();
      resolve(request.result);
    };
  });
}

export function validateExistingDraft(
  existing: unknown,
  input: ReviewedDraftCommit,
): SavedLearningDraft {
  const parsed = savedLearningDraftSchema.parse(existing);
  if (
    parsed.draftId !== input.draftId ||
    parsed.revision !== input.revision ||
    JSON.stringify(parsed.content) !== JSON.stringify(generatedContentSchema.parse(input.content))
  )
    throw new Error("此草稿编号已保存不同内容，未覆盖原记录");
  return parsed;
}

export const browserLearningDraftStore: ReviewedDraftStore & {
  list(): Promise<SavedLearningDraft[]>;
} = {
  async commitOnce(input) {
    const value = savedLearningDraftSchema.parse({ ...input, savedAt: new Date().toISOString() });
    const db = await openDatabase();
    try {
      return await new Promise<{ savedId: string }>((resolve, reject) => {
        const tx = db.transaction("drafts", "readwrite");
        const store = tx.objectStore("drafts");
        let message = "保存失败，草稿仍保留，请重试";
        tx.oncomplete = () => resolve({ savedId: value.draftId });
        tx.onabort = () => reject(new Error(message));
        tx.onerror = () => {};
        const request = store.get(value.draftId);
        request.onsuccess = () => {
          try {
            if (request.result !== undefined) {
              validateExistingDraft(request.result, value);
              return;
            }
            const count = store.count();
            count.onsuccess = () => {
              if (count.result >= 500) {
                message = "AI 学习库已达 500 条上限，请先导出备份";
                tx.abort();
                return;
              }
              store.add(value);
            };
          } catch {
            message = "草稿编号冲突或原记录损坏，未覆盖数据";
            tx.abort();
          }
        };
      });
    } finally {
      db.close();
    }
  },
  async list() {
    const db = await openDatabase();
    try {
      return await new Promise<SavedLearningDraft[]>((resolve, reject) => {
        const tx = db.transaction("drafts", "readonly");
        const request = tx.objectStore("drafts").getAll();
        let result: SavedLearningDraft[] = [];
        request.onsuccess = () => {
          const parsed = z.array(savedLearningDraftSchema).max(500).safeParse(request.result);
          if (!parsed.success) {
            tx.abort();
            return;
          }
          result = parsed.data.sort((a, b) => b.savedAt.localeCompare(a.savedAt));
        };
        tx.oncomplete = () => resolve(result);
        tx.onabort = () => reject(new Error("学习库读取失败，原始数据已保留，请勿清除浏览器数据"));
        tx.onerror = () => {};
      });
    } finally {
      db.close();
    }
  },
};
