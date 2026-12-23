// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { forwardRef, useId, type InputHTMLAttributes } from "react";

import { classNames } from "@/lib/class-names";

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  readonly label: string;
  readonly hint?: string;
  readonly error?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { className, error, hint, id, label, ...inputProps },
  ref,
) {
  const generatedId = useId();
  const inputId = id ?? generatedId;
  const helpId = `${inputId}-help`;

  return (
    <div className="field">
      <label className="field__label" htmlFor={inputId}>
        {label}
      </label>
      <input
        {...inputProps}
        ref={ref}
        aria-describedby={hint || error ? helpId : undefined}
        aria-invalid={Boolean(error)}
        className={classNames("input", error && "input--error", className)}
        id={inputId}
      />
      {hint || error ? (
        <p className={classNames("field__help", error && "field__help--error")} id={helpId}>
          {error ?? hint}
        </p>
      ) : null}
    </div>
  );
});
