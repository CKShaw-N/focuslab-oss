// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { advanceTimer, initialTimer, timerSchema, type Timer, type TimerAction } from "./timer";
import {
  workspaceDatabase,
  type WorkspaceScope,
} from "@/services/learner-profiles/workspace-database";

function open(scope?: WorkspaceScope): Promise<IDBDatabase> {
  const databaseName = workspaceDatabase("pomodoro", scope);
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    let blocked = false;
    request.onupgradeneeded = () => request.result.createObjectStore("state");
    request.onerror = () => reject(new Error("番茄钟存储不可用，请检查浏览器权限"));
    request.onblocked = () => {
      blocked = true;
      reject(new Error("请关闭其他页面后重试番茄钟"));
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

/** A single read/write transaction serializes actions and completion across tabs. */
export async function updateTimer(action: TimerAction, scope?: WorkspaceScope): Promise<Timer> {
  const database = await open(scope);
  try {
    return await new Promise<Timer>((resolve, reject) => {
      const transaction = database.transaction("state", "readwrite");
      const store = transaction.objectStore("state");
      let next: Timer;
      let failure = "番茄钟保存失败，未确认的操作不会显示为已保存";
      transaction.oncomplete = () => resolve(next);
      transaction.onabort = () => reject(new Error(failure));
      transaction.onerror = () => {};
      const request = store.get("local-default");
      request.onsuccess = () => {
        try {
          const state =
            request.result === undefined ? initialTimer : timerSchema.parse(request.result);
          next = advanceTimer(state, action, Date.now());
          if (JSON.stringify(next) !== JSON.stringify(request.result))
            store.put(next, "local-default");
        } catch (cause) {
          failure =
            cause instanceof Error && cause.message.startsWith("请先")
              ? cause.message
              : "番茄钟数据损坏或无法保存，原数据已保留；请勿清理浏览器数据";
          transaction.abort();
        }
      };
    });
  } finally {
    database.close();
  }
}
