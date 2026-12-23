// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { ReactNode } from "react";

export interface ResultSummaryItem {
  readonly label: string;
  readonly value: ReactNode;
}

export interface ResultSummaryProps {
  readonly description?: string;
  readonly items: readonly ResultSummaryItem[];
  readonly title: string;
}

export function ResultSummary({ description, items, title }: ResultSummaryProps) {
  return (
    <section className="result-summary">
      <header>
        <h2>{title}</h2>
        {description ? <p>{description}</p> : null}
      </header>
      <dl>
        {items.map((item) => (
          <div key={item.label}>
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
