// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useEffect, type RefObject } from "react";

const HISTORY_FLAG = "focusLabTraining";

function ownsHistoryEntry() {
  return Boolean((window.history.state as Record<string, unknown> | null)?.[HISTORY_FLAG]);
}

/**
 * While a training screen is open, the phone's back gesture (and the browser's
 * back button) should not drop the child out of the round. The screen adds one
 * history entry; going back opens the screen's controls, where exiting is one
 * tap away, and keeps the child on the page.
 */
function useBackOpensControls(active: boolean, ref: RefObject<HTMLElement | null>) {
  useEffect(() => {
    if (!active || typeof window === "undefined" || !window.history?.pushState) return;
    if (!ownsHistoryEntry()) {
      window.history.pushState({ ...window.history.state, [HISTORY_FLAG]: true }, "");
    }
    const onPop = (event: PopStateEvent) => {
      event.stopImmediatePropagation();
      window.history.pushState({ ...window.history.state, [HISTORY_FLAG]: true }, "");
      const handle = ref.current?.querySelector<HTMLButtonElement>(
        '.focus-bar__handle[aria-expanded="false"]',
      );
      handle?.click();
    };
    window.addEventListener("popstate", onPop, { capture: true });
    return () => {
      window.removeEventListener("popstate", onPop, { capture: true });
      if (!ownsHistoryEntry()) return;
      // Remove the extra entry quietly so other listeners don't treat it as a navigation.
      const swallow = (event: PopStateEvent) => event.stopImmediatePropagation();
      window.addEventListener("popstate", swallow, { capture: true, once: true });
      window.history.back();
    };
  }, [active, ref]);
}

/** Used by training surfaces portaled directly into document.body. */
export function useTrainingFocus(active: boolean, ref: RefObject<HTMLElement | null>) {
  useBackOpensControls(active, ref);
  useEffect(() => {
    if (!active) {
      ref.current?.focus({ preventScroll: true });
      return;
    }
    const surface = ref.current;
    const previousOverflow = document.body.style.overflow;
    const previousFocus = document.activeElement;
    const background = Array.from(document.body.children).filter(
      (element): element is HTMLElement => element instanceof HTMLElement && element !== surface,
    );
    const originalInert = background.map((element) => element.inert);
    background.forEach((element) => {
      element.inert = true;
    });
    document.body.style.overflow = "hidden";
    surface?.focus({ preventScroll: true });
    return () => {
      document.body.style.overflow = previousOverflow;
      background.forEach((element, index) => {
        element.inert = originalInert[index] ?? false;
      });
      if (previousFocus instanceof HTMLElement && previousFocus.isConnected) {
        previousFocus.focus({ preventScroll: true });
      }
    };
  }, [active, ref]);
}
