// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

import { Icon } from "@/components/ui";
import { LocalStorageArithmeticRepository } from "@/services/arithmetic/local-storage-arithmetic-repository";
import { LocalStorageSchulteRepository } from "@/services/schulte-grid/local-storage-schulte-repository";

import { moduleIcon } from "./child-module-card";
import { arithmeticProgress, schulteProgress, type ProgressLine } from "./progress";

async function readProgress(storage: Storage): Promise<ProgressLine[]> {
  const lines: (ProgressLine | null)[] = [];
  try {
    const schulte = await new LocalStorageSchulteRepository({ storage }).load();
    lines.push(schulteProgress(schulte.records));
  } catch {
    // Damaged records stay untouched; the training page explains them.
  }
  try {
    const arithmetic = await new LocalStorageArithmeticRepository({ storage }).load();
    lines.push(arithmeticProgress(arithmetic.records));
  } catch {
    // Same as above.
  }
  return lines.filter((line): line is ProgressLine => line !== null);
}

function Trend({ values }: { readonly values: readonly number[] }) {
  if (values.length < 2) return null;
  const width = 64;
  const height = 20;
  const step = width / (values.length - 1);
  const points = values
    .map(
      (value, index) =>
        `${(index * step).toFixed(1)},${(height - 2 - value * (height - 4)).toFixed(1)}`,
    )
    .join(" ");
  return (
    <svg aria-hidden="true" className="my-progress__trend" viewBox={`0 0 ${width} ${height}`}>
      <polyline points={points} />
    </svg>
  );
}

/** "我的进步" on the child home: best and latest for trainings with records on this device. */
export function MyProgress() {
  const [lines, setLines] = useState<readonly ProgressLine[]>([]);
  useEffect(() => {
    let cancelled = false;
    void readProgress(window.localStorage).then((next) => {
      if (!cancelled) setLines(next);
    });
    return () => {
      cancelled = true;
    };
  }, []);
  if (lines.length === 0) return null;
  return (
    <section aria-labelledby="my-progress-title" className="my-progress">
      <h2 id="my-progress-title">我的进步</h2>
      <ul>
        {lines.map((line) => (
          <li key={line.moduleId}>
            <Link className="my-progress__row" href={`/child/modules/${line.moduleId}`}>
              <span aria-hidden="true" className="my-progress__icon">
                <Icon name={moduleIcon(line.moduleId)} />
              </span>
              <span className="my-progress__text">
                <strong>{line.title}</strong>
                <span>
                  {line.best} · {line.latest}
                </span>
                {line.change ? <span className="my-progress__change">{line.change}</span> : null}
              </span>
              <Trend values={line.trend} />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
