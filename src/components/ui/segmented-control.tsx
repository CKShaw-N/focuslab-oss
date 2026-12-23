// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useRef, type KeyboardEvent } from "react";

import { classNames } from "@/lib/class-names";

export interface SegmentedControlOption<Value extends string> {
  readonly label: string;
  readonly shortLabel?: string;
  readonly value: Value;
}

export interface SegmentedControlProps<Value extends string> {
  readonly ariaLabel: string;
  readonly className?: string;
  readonly onChange: (value: Value) => void;
  readonly options: readonly SegmentedControlOption<Value>[];
  readonly value: Value;
}

export function SegmentedControl<Value extends string>({
  ariaLabel,
  className,
  onChange,
  options,
  value,
}: SegmentedControlProps<Value>) {
  const buttonRefs = useRef<Array<HTMLButtonElement | null>>([]);

  const selectAt = (index: number) => {
    const nextOption = options[index];
    if (!nextOption) return;
    onChange(nextOption.value);
    buttonRefs.current[index]?.focus();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      event.preventDefault();
      selectAt((index + 1) % options.length);
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      event.preventDefault();
      selectAt((index - 1 + options.length) % options.length);
    } else if (event.key === "Home") {
      event.preventDefault();
      selectAt(0);
    } else if (event.key === "End") {
      event.preventDefault();
      selectAt(options.length - 1);
    }
  };

  return (
    <div
      aria-label={ariaLabel}
      className={classNames("segmented-control", className)}
      role="radiogroup"
    >
      {options.map((option, index) => {
        const selected = option.value === value;
        return (
          <button
            aria-checked={selected}
            aria-label={option.label}
            className="segmented-control__option"
            key={option.value}
            ref={(node) => {
              buttonRefs.current[index] = node;
            }}
            role="radio"
            tabIndex={selected ? 0 : -1}
            type="button"
            onClick={() => onChange(option.value)}
            onKeyDown={(event) => handleKeyDown(event, index)}
          >
            <span className="segmented-control__full-label">{option.label}</span>
            <span className="segmented-control__short-label" aria-hidden="true">
              {option.shortLabel ?? option.label}
            </span>
          </button>
        );
      })}
    </div>
  );
}
