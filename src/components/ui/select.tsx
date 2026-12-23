// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { forwardRef, useId, type SelectHTMLAttributes } from "react";

import { classNames } from "@/lib/class-names";

export interface SelectOption {
  readonly label: string;
  readonly value: string;
  readonly disabled?: boolean;
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "children"> {
  readonly label: string;
  readonly options: readonly SelectOption[];
  readonly hint?: string;
  readonly error?: string;
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className, error, hint, id, label, options, ...selectProps },
  ref,
) {
  const generatedId = useId();
  const selectId = id ?? generatedId;
  const helpId = `${selectId}-help`;

  return (
    <div className="field">
      <label className="field__label" htmlFor={selectId}>
        {label}
      </label>
      <select
        {...selectProps}
        ref={ref}
        aria-describedby={hint || error ? helpId : undefined}
        aria-invalid={Boolean(error)}
        className={classNames("select", error && "input--error", className)}
        id={selectId}
      >
        {options.map((option) => (
          <option disabled={option.disabled} key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      {hint || error ? (
        <p className={classNames("field__help", error && "field__help--error")} id={helpId}>
          {error ?? hint}
        </p>
      ) : null}
    </div>
  );
});
