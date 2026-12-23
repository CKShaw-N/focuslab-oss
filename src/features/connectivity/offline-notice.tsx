// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

import { Icon } from "@/components/ui";

function subscribe(onChange: () => void): () => void {
  window.addEventListener("online", onChange);
  window.addEventListener("offline", onChange);
  return () => {
    window.removeEventListener("online", onChange);
    window.removeEventListener("offline", onChange);
  };
}

const readOnline = () => navigator.onLine;
const serverOnline = () => true;

const BACK_ONLINE_MS = 4_000;

/**
 * A small card a 6 to 10 year old can read when the network drops: what still
 * works, what has to wait, and that their scores are safe.
 */
export function OfflineNotice() {
  const online = useSyncExternalStore(subscribe, readOnline, serverOnline);
  const [wasOffline, setWasOffline] = useState(false);
  const [showBack, setShowBack] = useState(false);

  // Remember the drop so the card can say the network is back.
  if (!online && !wasOffline) setWasOffline(true);
  if (online && wasOffline) {
    setWasOffline(false);
    setShowBack(true);
  }

  useEffect(() => {
    if (!showBack) return undefined;
    const timer = window.setTimeout(() => setShowBack(false), BACK_ONLINE_MS);
    return () => window.clearTimeout(timer);
  }, [showBack]);

  if (online && !showBack) return null;

  if (online) {
    return (
      <div className="offline-notice offline-notice--back" role="status">
        <Icon name="wifi-high" size="lg" />
        <p>
          <strong>网络回来啦！</strong>
        </p>
      </div>
    );
  }

  return (
    <div className="offline-notice" role="status">
      <Icon name="wifi-slash" size="lg" />
      <div>
        <p>
          <strong>网络断开了，别担心</strong>
        </p>
        <p>这一页还能接着练，成绩会先存在这台设备上。</p>
        <p className="offline-notice__wait">换页面、看电影片段、问 AI，要等网络回来。</p>
      </div>
    </div>
  );
}
