// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useEffect } from "react";

/** Registers /sw.js so pages a child has opened still open without a network. */
export function ServiceWorkerRegistration({ enabled }: { readonly enabled: boolean }) {
  useEffect(() => {
    if (!enabled || !("serviceWorker" in navigator)) return;
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).catch(() => {
      // Offline support is a bonus; the app works the same without it.
    });
  }, [enabled]);
  return null;
}
