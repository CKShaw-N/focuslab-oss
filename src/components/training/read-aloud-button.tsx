// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useEffect, useSyncExternalStore } from "react";

import { Icon } from "@/components/ui";

function canSpeak(): boolean {
  return (
    typeof window !== "undefined" &&
    "speechSynthesis" in window &&
    typeof window.SpeechSynthesisUtterance === "function"
  );
}

const noop = () => () => {};

/** Reads Chinese text aloud with the browser's own voice, for children still learning to read. */
export function speakChinese(text: string): boolean {
  if (!canSpeak()) return false;
  const synth = window.speechSynthesis;
  synth.cancel();
  const utterance = new window.SpeechSynthesisUtterance(text);
  utterance.lang = "zh-CN";
  utterance.rate = 0.9;
  const voice = synth.getVoices().find((entry) => entry.lang?.toLowerCase().startsWith("zh"));
  if (voice) utterance.voice = voice;
  synth.speak(utterance);
  return true;
}

/** A small "读给我听" button; hidden on devices without speech. */
export function ReadAloudButton({ text }: { readonly text: string }) {
  const supported = useSyncExternalStore(noop, canSpeak, () => false);
  useEffect(() => {
    if (!supported) return undefined;
    return () => {
      if (canSpeak()) window.speechSynthesis.cancel();
    };
  }, [supported, text]);
  if (!supported) return null;
  return (
    <button className="read-aloud-button" type="button" onClick={() => speakChinese(text)}>
      <Icon name="speaker-high" size="sm" />
      读给我听
    </button>
  );
}
