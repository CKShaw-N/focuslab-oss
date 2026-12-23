// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { ReactNode } from "react";

export interface SettingsRowProps {
  readonly control: ReactNode;
  readonly description?: string;
  readonly label: string;
}

export function SettingsRow({ control, description, label }: SettingsRowProps) {
  return (
    <div className="settings-row">
      <div className="settings-row__copy">
        <strong>{label}</strong>
        {description ? <span>{description}</span> : null}
      </div>
      <div className="settings-row__control">{control}</div>
    </div>
  );
}
