// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

export interface LoadingStateProps {
  readonly label?: string;
}

export function LoadingState({ label = "正在加载" }: LoadingStateProps) {
  return (
    <div aria-live="polite" className="loading-state" role="status">
      <span aria-hidden="true" className="loading-state__spinner" />
      <span>{label}</span>
    </div>
  );
}
