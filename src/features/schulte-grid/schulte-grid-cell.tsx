// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { memo } from "react";

import type { SchulteTrainingCell } from "@/modules/schulte-grid";

export interface SchulteGridCellProps {
  readonly cell: SchulteTrainingCell;
  readonly completed: boolean;
  readonly disabled: boolean;
  readonly marked: boolean;
  readonly onSelect: (value: number) => void;
}

export const SchulteGridCell = memo(function SchulteGridCell({
  cell,
  completed,
  disabled,
  marked,
  onSelect,
}: SchulteGridCellProps) {
  return (
    <button
      aria-label={`${cell.accessibleLabel}${completed ? "，已完成" : ""}`}
      className="schulte-grid__cell"
      data-completed={marked ? "true" : undefined}
      data-tone={cell.tone}
      disabled={disabled}
      type="button"
      onClick={() => onSelect(cell.value)}
    >
      {cell.label}
    </button>
  );
});
