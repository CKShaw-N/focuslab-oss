// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { Flashcard } from "@/modules/flashcards";

export interface FlashcardImageProps {
  readonly alt: string;
  readonly imageUrl: Flashcard["imageUrl"];
}

export function FlashcardImage({ alt, imageUrl }: FlashcardImageProps) {
  if (!imageUrl) return null;
  return (
    <div className="flashcard-image">
      {/* Dynamic user-managed HTTPS/local URLs cannot be enumerated in Next Image remotePatterns. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img alt={alt} loading="lazy" referrerPolicy="no-referrer" src={imageUrl} />
    </div>
  );
}
