// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { TreeStage } from "./forest";

const LABELS = [
  "一颗安静的小星球",
  "星球上长出了草",
  "草地上开了花",
  "星球上盖起了小屋",
  "小屋亮起了灯",
] as const;

/**
 * A tiny round world that fills up while the child focuses: grass, flowers, a little house,
 * then a lamp and stars. If the round is given up, the lights go out.
 */
export function FocusPlanet({
  stage,
  wilted = false,
}: {
  readonly stage: TreeStage;
  readonly wilted?: boolean;
}) {
  const label = wilted ? "星球暗下来了" : LABELS[stage];
  return (
    <svg
      aria-label={label}
      className="focus-planet"
      data-stage={stage}
      data-wilted={wilted ? "true" : undefined}
      role="img"
      viewBox="0 0 64 64"
    >
      <g className="focus-planet__stars">
        <circle cx="10" cy="12" r="1" />
        <circle cx="54" cy="9" r="1.2" />
        {stage >= 4 && !wilted ? (
          <>
            <circle className="focus-planet__twinkle" cx="48" cy="22" r="1.4" />
            <circle className="focus-planet__twinkle" cx="14" cy="26" r="1.1" />
            <circle className="focus-planet__twinkle" cx="30" cy="6" r="1" />
          </>
        ) : null}
      </g>
      <circle className="focus-planet__body" cx="32" cy="44" r="16" />
      <circle className="focus-planet__crater" cx="25" cy="49" r="2.5" />
      <circle className="focus-planet__crater" cx="38" cy="52" r="1.6" />
      {stage >= 1 ? (
        <path className="focus-planet__grass" d="M17 40 Q32 22 47 40 Q32 34 17 40 Z" />
      ) : null}
      {stage >= 2 ? (
        <g className="focus-planet__flowers">
          <circle cx="22" cy="34" r="1.6" />
          <circle cx="41" cy="33" r="1.6" />
          <circle cx="45" cy="37" r="1.3" />
        </g>
      ) : null}
      {stage >= 3 ? (
        <g className="focus-planet__house">
          <rect x="27" y="22" width="9" height="8" />
          <path d="M25.5 22.5 L31.5 16.5 L37.5 22.5 Z" />
          <rect className="focus-planet__window" x="30" y="24.5" width="3" height="3" />
        </g>
      ) : null}
      {stage >= 4 ? (
        <g className="focus-planet__lamp">
          <path d="M42 30 L42 19" />
          <circle className="focus-planet__light" cx="42" cy="18" r="2.2" />
        </g>
      ) : null}
    </svg>
  );
}

/** One small planet per finished round today, up to ten, then a count. */
export function PlanetRow({ today, total }: { readonly today: number; readonly total: number }) {
  const shown = Math.min(today, 10);
  return (
    <div
      className="focus-forest"
      aria-label={`我的小星系：今天点亮了 ${today} 颗，一共 ${total} 颗`}
    >
      <span aria-hidden="true" className="focus-forest__trees">
        {Array.from({ length: shown }, (_, index) => (
          <svg className="focus-forest__planet" key={index} viewBox="0 0 16 16">
            <circle cx="8" cy="9" r="5.5" />
            <path d="M2 10 Q8 5.5 14 10" />
          </svg>
        ))}
        {today > shown ? <span>+{today - shown}</span> : null}
      </span>
      <span>
        我的小星系：今天 {today} 颗 · 一共 {total} 颗
      </span>
    </div>
  );
}
