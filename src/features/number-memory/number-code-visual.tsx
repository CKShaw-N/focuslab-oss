// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import type { NumberCode } from "@/modules/number-memory";
import { useNumberImage } from "./use-number-image";

export interface NumberCodeVisualProps {
  readonly alt: string;
  readonly imageSource: NumberCode["imageSource"];
  readonly compact?: boolean;
  readonly number?: number;
}

export function NumberCodeVisual({
  alt,
  compact = false,
  imageSource,
  number,
}: NumberCodeVisualProps) {
  const local = useNumberImage(number);
  imageSource = local.url ?? imageSource;
  if (imageSource.startsWith("emoji:")) {
    return (
      <span
        aria-label={alt}
        className="number-code-visual number-code-visual--emoji"
        data-compact={compact}
        role="img"
      >
        {imageSource.slice("emoji:".length)}
      </span>
    );
  }
  return (
    <span className="number-code-visual" data-compact={compact}>
      {/* User-managed HTTPS/local assets cannot be enumerated in Next Image remotePatterns. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img alt={alt} loading="lazy" referrerPolicy="no-referrer" src={imageSource} />
    </span>
  );
}
