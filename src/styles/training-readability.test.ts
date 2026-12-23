// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const limeOverrides = readFileSync(
  resolve(process.cwd(), "src", "styles", "lime-overrides.css"),
  "utf8",
);
const numberMemoryStyles = readFileSync(
  resolve(process.cwd(), "src", "styles", "number-memory.css"),
  "utf8",
);
const schulteStyles = readFileSync(
  resolve(process.cwd(), "src", "styles", "schulte-grid.css"),
  "utf8",
);
const arithmeticStyles = readFileSync(
  resolve(process.cwd(), "src", "styles", "arithmetic.css"),
  "utf8",
);

describe("training readability style contracts", () => {
  it("uses the dark on-primary foreground for lime number-memory tiles", () => {
    expect(limeOverrides).toMatch(
      /\.number-sequence-values strong\s*\{[^}]*color:\s*var\(--color-on-primary\)/s,
    );
  });

  it.each([
    ["blue", "--color-primary-soft"],
    ["coral", "--color-danger-soft"],
    ["gold", "--color-warning-soft"],
    ["teal", "--color-surface-soft"],
  ] as const)("keeps %s Schulte cells on a dark semantic surface", (tone, token) => {
    expect(limeOverrides).toMatch(
      new RegExp(
        `\\.schulte-grid__cell\\[data-tone="${tone}"\\]\\s*\\{[^}]*background:\\s*var\\(${token}\\)`,
        "s",
      ),
    );
  });

  it("keeps the number-code detail visible beside a scrollable catalog on desktop", () => {
    expect(numberMemoryStyles).toMatch(
      /\.number-code-library__workspace\s*\{[^}]*grid-template-columns:\s*minmax\(0, 3fr\) minmax\(22rem, 2fr\)/s,
    );
    expect(numberMemoryStyles).toMatch(
      /\.number-code-library__detail-panel\s*\{[^}]*position:\s*sticky/s,
    );
    expect(numberMemoryStyles).toMatch(
      /\.number-code-library__grid-scroll\s*\{[^}]*overflow-y:\s*auto/s,
    );
  });

  it("contains the Schulte workspace and rounds its task surfaces", () => {
    expect(schulteStyles).toMatch(
      /\.schulte-trainer\s*\{[^}]*width:\s*min\(100%, 72rem\)[^}]*margin-inline:\s*auto/s,
    );
    expect(schulteStyles).toMatch(
      /\.schulte-grid-stage\s*\{[^}]*border-radius:\s*var\(--radius-xl\)/s,
    );
  });

  it("keeps the Schulte result badge and summary metrics readable on the lime result surface", () => {
    expect(limeOverrides).toMatch(
      /\.schulte-results\s*>\s*div\s*>\s*\.badge\s*\{[^}]*background:\s*var\(--color-surface\)[^}]*color:\s*var\(--color-primary\)/s,
    );
    expect(limeOverrides).toMatch(
      /\.schulte-results\s*>\s*dl\s*>\s*div\s*\{[^}]*background:\s*var\(--color-surface\)[^}]*color:\s*var\(--color-ink\)/s,
    );
    expect(limeOverrides).toMatch(
      /\.schulte-results\s*>\s*dl\s+dt\s*\{[^}]*color:\s*var\(--color-ink-muted\)/s,
    );
    expect(limeOverrides).toMatch(
      /\.schulte-results\s*>\s*dl\s+dd\s*\{[^}]*color:\s*var\(--color-ink\)/s,
    );
  });

  it("keeps the flashcard answer centered without a nested background panel", () => {
    expect(limeOverrides).toMatch(
      /\.flashcard-study-card__answer\s*\{[^}]*width:\s*min\(100%,\s*34rem\)[^}]*background:\s*transparent/s,
    );
  });

  it("joins the arithmetic result hero and content into one rounded container", () => {
    expect(arithmeticStyles).toMatch(
      /\.arithmetic-results\s*\{[^}]*overflow:\s*hidden[^}]*border-radius:\s*var\(--radius-xl\)[^}]*background:\s*var\(--color-surface\)/s,
    );
    expect(arithmeticStyles).toMatch(
      /\.arithmetic-results__content\s*\{[^}]*padding:\s*var\(--space-6\)[^}]*background:\s*var\(--color-surface\)/s,
    );
  });

  it("uses a rounded arithmetic hero and a dark readable difficulty pill", () => {
    expect(arithmeticStyles).toMatch(
      /\.arithmetic-header\s*\{[^}]*border-radius:\s*var\(--radius-xl\)[^}]*background:\s*var\(--color-surface\)/s,
    );
    expect(arithmeticStyles).toMatch(
      /\.arithmetic-level\s*\{[^}]*border-radius:\s*var\(--radius-pill\)[^}]*color:\s*var\(--color-primary\)[^}]*background:\s*var\(--color-primary-soft\)/s,
    );
  });
});
