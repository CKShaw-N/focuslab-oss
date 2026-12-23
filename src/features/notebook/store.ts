// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";
import {
  workspaceDatabase,
  type WorkspaceScope,
} from "@/services/learner-profiles/workspace-database";
export const noteSchema = z
  .object({
    id: z.string().uuid(),
    title: z.string().max(200),
    body: z.string().max(20000),
    category: z.string().max(80),
    important: z.boolean(),
    revision: z.number().int().nonnegative(),
    updatedAt: z.string().datetime(),
    deleted: z.boolean(),
  })
  .strict();
export type Note = z.infer<typeof noteSchema>;
export function validatePermanentDeletion(expected: Note, stored: unknown): Note {
  const candidate = noteSchema.parse(expected);
  if (stored === undefined) throw new Error("笔记已不存在，请刷新列表");
  const current = noteSchema.parse(stored);
  if (!candidate.deleted || !current.deleted)
    throw new Error("只能永久删除回收站笔记；该笔记可能已在其他页面恢复");
  if (
    candidate.id !== current.id ||
    candidate.revision !== current.revision ||
    candidate.updatedAt !== current.updatedAt
  )
    throw new Error("笔记已在其他页面变更，未删除。请刷新后确认最新内容");
  return current;
}

export async function permanentlyDeleteNote(expected: Note, scope?: WorkspaceScope): Promise<void> {
  const candidate = noteSchema.parse(expected);
  const db = await open(scope);
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("notes", "readwrite");
      const store = tx.objectStore("notes");
      let message = "永久删除失败，笔记未删除，请重试";
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(new Error(message));
      tx.onerror = () => {};
      const request = store.get(candidate.id);
      request.onsuccess = () => {
        try {
          store.delete(validatePermanentDeletion(candidate, request.result).id);
        } catch (cause) {
          message = cause instanceof Error ? cause.message : message;
          tx.abort();
        }
      };
    });
  } finally {
    db.close();
  }
}

export function nextNote(note: Note, current?: Note): Note {
  const parsed = noteSchema.parse(note);
  if (current && current.revision !== parsed.revision)
    throw new Error("其他页面已修改此笔记。当前文字仍保留，请先复制，再刷新读取最新版本。");
  if (!current && parsed.revision !== 0) throw new Error("原笔记不存在，当前编辑内容已保留");
  return { ...parsed, revision: parsed.revision + 1, updatedAt: new Date().toISOString() };
}
async function open(scope?: WorkspaceScope) {
  const databaseName = workspaceDatabase("notebook", scope);
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    let blocked = false;
    request.onupgradeneeded = () => request.result.createObjectStore("notes", { keyPath: "id" });
    request.onerror = () => reject(new Error("无法打开笔记存储"));
    request.onblocked = () => {
      blocked = true;
      reject(new Error("请关闭其他笔记页面后重试"));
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
// Validate and merge inside one transaction; never overwrite existing IDs.
export async function importNotes(input: Note[], scope?: WorkspaceScope) {
  const { validateNotes, mergeBackup } = await import("./backup");
  const incoming = validateNotes(input);
  const db = await open(scope);
  try {
    return await new Promise<ReturnType<typeof mergeBackup>>((resolve, reject) => {
      const tx = db.transaction("notes", "readwrite");
      const store = tx.objectStore("notes");
      let result: ReturnType<typeof mergeBackup>;
      let message = "导入失败，原有笔记未改变，请检查存储空间后重试";
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(new Error(message));
      tx.onerror = () => {};
      const request = store.getAll();
      request.onsuccess = () => {
        try {
          result = mergeBackup(validateNotes(request.result), incoming);
          for (const note of result.added) store.add(note);
        } catch (cause) {
          message = cause instanceof Error ? cause.message : message;
          tx.abort();
        }
      };
    });
  } finally {
    db.close();
  }
}
export async function loadNotes(scope?: WorkspaceScope): Promise<Note[]> {
  const db = await open(scope);
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction("notes").objectStore("notes").getAll();
      request.onerror = () => reject(new Error("笔记读取失败"));
      request.onsuccess = () => {
        try {
          resolve(z.array(noteSchema).max(1000).parse(request.result));
        } catch {
          reject(new Error("笔记数据损坏，已保留原始数据，请勿清除浏览器存储"));
        }
      };
    });
  } finally {
    db.close();
  }
}
export async function saveNote(input: Note, scope?: WorkspaceScope): Promise<Note> {
  const note = noteSchema.parse(input);
  const db = await open(scope);
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction("notes", "readwrite");
      const store = tx.objectStore("notes");
      let result: Note;
      let message = "笔记保存失败，编辑内容仍在，请复制备份后重试";
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(new Error(message));
      tx.onerror = () => {};
      const request = store.get(note.id);
      request.onsuccess = () => {
        try {
          result = nextNote(
            note,
            request.result === undefined ? undefined : noteSchema.parse(request.result),
          );
          const count = store.count();
          count.onsuccess = () => {
            try {
              if (request.result === undefined && count.result >= 1000) {
                message = "笔记达到 1000 条上限（含回收站）";
                tx.abort();
                return;
              }
              store.put(result);
            } catch {
              tx.abort();
            }
          };
        } catch (cause) {
          message = cause instanceof Error ? cause.message : message;
          tx.abort();
        }
      };
    });
  } finally {
    db.close();
  }
}
