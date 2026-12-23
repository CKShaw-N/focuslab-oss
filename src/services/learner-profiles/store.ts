// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import {
  changeProfile,
  profileRegistrySchema,
  readProfileRegistry,
  type ProfileRegistry,
} from "@/modules/learner-profiles/profiles";
import { notifyProfileChange } from "./profile-events";

export const PROFILE_DB = "focuslab.learner-profiles";
async function open() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(PROFILE_DB, 1);
    let blocked = false;
    request.onupgradeneeded = () => request.result.createObjectStore("registry");
    request.onerror = () => reject(new Error("无法打开档案存储"));
    request.onblocked = () => {
      blocked = true;
      reject(new Error("请关闭其他档案页面后重试"));
    };
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) {
        db.close();
        return;
      }
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}
async function transact(change?: {
  revision: number;
  action: Parameters<typeof changeProfile>[2];
}) {
  const db = await open();
  try {
    return await new Promise<ProfileRegistry>((resolve, reject) => {
      const tx = db.transaction("registry", change ? "readwrite" : "readonly");
      const store = tx.objectStore("registry");
      let result: ProfileRegistry;
      let error = "档案读取或保存失败，原数据未修改";
      tx.oncomplete = () => resolve(result);
      tx.onabort = () => reject(new Error(error));
      tx.onerror = () => {};
      const request = store.get("current");
      request.onsuccess = () => {
        try {
          result =
            request.result === undefined
              ? readProfileRegistry(null)
              : profileRegistrySchema.parse(request.result);
          if (change) {
            result = changeProfile(result, change.revision, change.action);
            store.put(result, "current");
          }
        } catch {
          error = "档案已变化、名称重复或数据无效。请保留输入并重新读取；原数据未修改。";
          tx.abort();
        }
      };
    });
  } finally {
    db.close();
  }
}
export function loadProfiles() {
  return transact();
}
export async function saveProfileChange(
  revision: number,
  action: Parameters<typeof changeProfile>[2],
) {
  const result = await transact({ revision, action });
  notifyProfileChange();
  return result;
}
