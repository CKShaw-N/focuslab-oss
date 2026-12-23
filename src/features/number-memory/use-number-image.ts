// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import { useEffect, useState } from "react";
import {
  NUMBER_IMAGES_CHANGED,
  readNumberImage,
} from "@/services/number-memory/local-number-images";
import { errorMessage } from "@/lib/error-message";

export function useNumberImage(number?: number) {
  const [image, setImage] = useState<{ number: number; url: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  useEffect(() => {
    if (number === undefined) return;
    let generation = 0;
    let url: string | null = null;
    const load = async () => {
      const current = ++generation;
      try {
        const blob = await readNumberImage(number);
        if (current !== generation) return;
        const next = blob ? URL.createObjectURL(blob) : null;
        if (url) URL.revokeObjectURL(url);
        url = next;
        setImage(next ? { number, url: next } : null);
        setError(null);
      } catch (cause) {
        if (current === generation) setError(errorMessage(cause, "图片读取失败"));
      }
    };
    void load();
    window.addEventListener(NUMBER_IMAGES_CHANGED, load);
    window.addEventListener("focus", load);
    return () => {
      ++generation;
      if (url) URL.revokeObjectURL(url);
      window.removeEventListener(NUMBER_IMAGES_CHANGED, load);
      window.removeEventListener("focus", load);
    };
  }, [number]);
  return { url: image?.number === number ? image?.url : null, error };
}
