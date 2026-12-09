"use client";

import { useEffect, type RefObject } from "react";

/** Used by training surfaces portaled directly into document.body. */
export function useTrainingFocus(active: boolean, ref: RefObject<HTMLElement | null>) {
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
