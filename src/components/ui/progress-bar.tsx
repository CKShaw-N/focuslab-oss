// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { classNames } from "@/lib/class-names";

export interface ProgressBarProps {
  readonly className?: string;
  readonly label: string;
  readonly max: number;
  readonly showValue?: boolean;
  readonly value: number;
}

export function ProgressBar({ className, label, max, showValue = true, value }: ProgressBarProps) {
  const safeMax = Math.max(1, max);
  const safeValue = Math.min(Math.max(0, value), safeMax);
  const percentage = Math.round((safeValue / safeMax) * 100);

  return (
    <div className={classNames("progress-bar", className)}>
      <div className="progress-bar__copy">
        <span>{label}</span>
        {showValue ? <strong>{percentage}%</strong> : null}
      </div>
      <progress aria-label={label} max={safeMax} value={safeValue} />
    </div>
  );
}
