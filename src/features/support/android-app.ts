// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

/**
 * Works out whether the page is running inside the FocusLab Android app (a Trusted
 * Web Activity). Google Play does not allow payment or donation links other than its
 * own billing inside an app, so donation content stays on the website only.
 *
 * The app opens the site with `?source=android-app` (newer builds), and Chrome sets
 * document.referrer to `android-app://<package>` on the first page it opens. Either
 * mark is kept in sessionStorage, which belongs to this app session only and is not
 * shared with the same site opened in the phone's browser.
 */
export const ANDROID_APP_SESSION_KEY = "focuslab:android-app";

export function detectAndroidApp(
  location: Pick<Location, "search">,
  referrer: string,
  storage: Pick<Storage, "getItem" | "setItem"> | null,
): boolean {
  let marked = false;
  try {
    marked = storage?.getItem(ANDROID_APP_SESSION_KEY) === "1";
  } catch {
    marked = false;
  }
  const fromQuery = new URLSearchParams(location.search).get("source") === "android-app";
  const fromReferrer = referrer.startsWith("android-app://");
  if ((fromQuery || fromReferrer) && !marked) {
    try {
      storage?.setItem(ANDROID_APP_SESSION_KEY, "1");
    } catch {
      // Storage can be unavailable; the check still answers for this page.
    }
  }
  return marked || fromQuery || fromReferrer;
}

export function isInsideAndroidApp(): boolean {
  if (typeof window === "undefined") return false;
  let storage: Storage | null = null;
  try {
    storage = window.sessionStorage;
  } catch {
    storage = null;
  }
  return detectAndroidApp(window.location, document.referrer, storage);
}
