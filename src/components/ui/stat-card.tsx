// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { ReactNode } from "react";

import type { AppIconName } from "@/types/icon";

import { Icon } from "./icon";

export interface StatCardProps {
  readonly icon?: AppIconName;
  readonly label: string;
  readonly value: ReactNode;
}

export function StatCard({ icon, label, value }: StatCardProps) {
  return (
    <div className="stat-card">
      {icon ? (
        <span aria-hidden="true" className="stat-card__icon">
          <Icon name={icon} />
        </span>
      ) : null}
      <div>
        <strong>{value}</strong>
        <span>{label}</span>
      </div>
    </div>
  );
}
