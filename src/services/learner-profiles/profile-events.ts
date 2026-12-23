// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

export const PROFILE_EVENTS = "focuslab:learner-registry-changed";

/** Advisory invalidation only; no names, IDs or learning contents leave this tab. */
export function notifyProfileChange() {
  if (typeof window === "undefined") return;
  window.dispatchEvent(new Event(PROFILE_EVENTS));
  try {
    const channel = new BroadcastChannel(PROFILE_EVENTS);
    channel.postMessage("changed");
    channel.close();
  } catch {
    // A committed save must not be reported as failed because notification failed.
    // Browser controllers additionally invalidate when returning to a visible tab.
  }
}
