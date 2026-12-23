// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import { useEffect, useSyncExternalStore } from "react";
import { Button } from "@/components/ui";

/**
 * Pronunciation uses the browser's own speech synthesis, so no audio files (and no audio
 * licences) ship with the app. Devices without it simply don't show the button.
 */
function canSpeak(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance === "function"
  );
}

const noop = () => () => {};

export function speakEnglish(text: string, rate = 0.85): boolean {
  if (!canSpeak()) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new window.SpeechSynthesisUtterance(text);
  utterance.lang = "en-US";
  utterance.rate = rate;
  const voice = synth.getVoices().find((entry) => entry.lang?.toLowerCase().startsWith("en"));
  if (voice) utterance.voice = voice;
  synth.speak(utterance);
  return true;
}

export interface SpeakButtonProps {
  readonly text: string;
  readonly label: string;
  readonly rate?: number;
}

export function SpeakButton({ text, label, rate }: SpeakButtonProps) {
  const supported = useSyncExternalStore(noop, canSpeak, () => false);
  useEffect(() => {
    if (!supported) return;
    // Stop reading when the word on screen changes or the child leaves.
    return () => {
      if (canSpeak()) window.speechSynthesis.cancel();
    };
  }, [supported, text]);
  if (!supported) return null;
  return (
    <Button variant="secondary" size="sm" onClick={() => speakEnglish(text, rate)}>
      {label}
    </Button>
  );
}
