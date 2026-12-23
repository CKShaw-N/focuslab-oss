// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { createWorkspaceController } from "./workspace-controller";
import { PROFILE_EVENTS } from "./profile-events";

/** Selection stays tab-local; changes in other tabs revoke, never select an identity. */
export function createBrowserWorkspaceController() {
  // Fail before exposing a controller if cross-tab notification is unavailable.
  const channel = new BroadcastChannel(PROFILE_EVENTS);
  const controller = createWorkspaceController(window.localStorage);
  let disposed = false;
  const invalidate = () => controller.invalidate();
  const onMessage = (event: MessageEvent) => {
    if (event.data === "changed") invalidate();
  };
  const onVisible = () => {
    if (document.visibilityState === "visible") invalidate();
  };
  channel.addEventListener("message", onMessage);
  window.addEventListener(PROFILE_EVENTS, invalidate);
  window.addEventListener("focus", invalidate);
  document.addEventListener("visibilitychange", onVisible);
  return Object.freeze({
    ...controller,
    select: (id: string) => {
      if (disposed) return Promise.reject(new Error("档案控制器已关闭"));
      return controller.select(id);
    },
    dispose() {
      disposed = true;
      controller.invalidate();
      channel.close();
      window.removeEventListener(PROFILE_EVENTS, invalidate);
      window.removeEventListener("focus", invalidate);
      document.removeEventListener("visibilitychange", onVisible);
    },
  });
}
