// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

export interface TimerProps {
  readonly label: string;
  readonly seconds: number;
}

function formatTime(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(safeSeconds / 60);
  const remainingSeconds = safeSeconds % 60;
  return `${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

export function Timer({ label, seconds }: TimerProps) {
  return (
    <div aria-label={`${label} ${formatTime(seconds)}`} className="timer" role="timer">
      <span>{label}</span>
      <strong>{formatTime(seconds)}</strong>
    </div>
  );
}
