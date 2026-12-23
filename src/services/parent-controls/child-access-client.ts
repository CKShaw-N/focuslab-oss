// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { parentControlSnapshotSchema, type ParentControlSnapshot } from "@/permissions";

const CHILD_ACCESS_TIMEOUT_MS = 10_000;

/** Last permissions the server sent, so training still opens when the device is offline. */
export const CHILD_ACCESS_CACHE_KEY = "focuslab.child-access.last";

function rememberSnapshot(snapshot: ParentControlSnapshot) {
  try {
    globalThis.localStorage?.setItem(CHILD_ACCESS_CACHE_KEY, JSON.stringify(snapshot));
  } catch {
    // Storage full or blocked: offline use just falls back to the error message.
  }
}

function rememberedSnapshot(): ParentControlSnapshot | null {
  try {
    const raw = globalThis.localStorage?.getItem(CHILD_ACCESS_CACHE_KEY);
    if (!raw) return null;
    const parsed = parentControlSnapshotSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function loadChildAccessSnapshot(): Promise<ParentControlSnapshot> {
  let response: Response;
  try {
    response = await fetch("/api/child-access", {
      cache: "no-store",
      signal:
        typeof AbortSignal.timeout === "function"
          ? AbortSignal.timeout(CHILD_ACCESS_TIMEOUT_MS)
          : null,
    });
  } catch {
    // No network: keep using the parent's last known settings instead of locking the child out.
    const remembered = rememberedSnapshot();
    if (remembered) return remembered;
    throw new Error("网络连接不稳定，暂时读取不到训练权限");
  }
  // Check the status before parsing: an error page is HTML, and its parse error means nothing to a child.
  if (!response.ok) throw new Error("无法读取儿童训练权限");
  let body: unknown;
  try {
    body = await response.json();
  } catch {
    throw new Error("无法读取儿童训练权限");
  }
  const snapshot = parentControlSnapshotSchema.parse(body);
  rememberSnapshot(snapshot);
  return snapshot;
}
