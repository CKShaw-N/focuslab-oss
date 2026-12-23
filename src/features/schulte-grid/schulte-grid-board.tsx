// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { memo, useMemo, type CSSProperties } from "react";

import type {
  SchulteGridLayout,
  SchulteGridSize,
  SchulteSessionStatus,
  SchulteTrainingCell,
  SchulteTrainingTarget,
} from "@/modules/schulte-grid";

import { SchulteGridCell } from "./schulte-grid-cell";

interface SchulteGridStyle extends CSSProperties {
  "--schulte-cell-size"?: string;
  "--schulte-container-size"?: string;
  "--schulte-font-size"?: string;
  "--schulte-gap"?: string;
  "--schulte-padding"?: string;
}

export interface SchulteGridBoardProps {
  readonly cells: readonly SchulteTrainingCell[];
  readonly layout: SchulteGridLayout | null;
  readonly onSelect: (value: number) => void;
  readonly showCompleted: boolean;
  readonly size: SchulteGridSize;
  readonly status: SchulteSessionStatus;
  readonly targetIndex: number;
  readonly targets: readonly SchulteTrainingTarget[];
}

export const SchulteGridBoard = memo(function SchulteGridBoard({
  cells,
  layout,
  onSelect,
  showCompleted,
  size,
  status,
  targetIndex,
  targets,
}: SchulteGridBoardProps) {
  const style = useMemo<SchulteGridStyle>(() => {
    const nextStyle: SchulteGridStyle = {
      gridTemplateColumns: `repeat(${size}, minmax(0, 1fr))`,
    };
    if (layout) {
      nextStyle["--schulte-cell-size"] = `${layout.cellSize}px`;
      nextStyle["--schulte-container-size"] = `${layout.containerSize}px`;
      nextStyle["--schulte-font-size"] = `${layout.fontSize}px`;
      nextStyle["--schulte-gap"] = `${layout.gap}px`;
      nextStyle["--schulte-padding"] = `${layout.padding}px`;
    }
    return nextStyle;
  }, [layout, size]);
  const completedValues = useMemo(
    () => new Set(targets.slice(0, targetIndex).map((target) => target.value)),
    [targetIndex, targets],
  );

  return (
    <div
      aria-label={`${size}乘${size}舒尔特方格`}
      className="schulte-grid"
      data-grid-size={size}
      data-status={status}
      role="group"
      style={style}
    >
      {cells.map((cell) => {
        const completed = completedValues.has(cell.value);
        return (
          <SchulteGridCell
            cell={cell}
            completed={completed}
            disabled={status !== "running" || completed}
            key={cell.value}
            marked={completed && showCompleted}
            onSelect={onSelect}
          />
        );
      })}
    </div>
  );
});
