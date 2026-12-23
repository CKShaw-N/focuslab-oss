// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

/**
 * A line drawing of a small room with numbered stations and a dashed route,
 * so a route template reads as a walk through a place at a glance.
 */

const STATIONS: readonly (readonly [number, number])[] = [
  [96, 188],
  [150, 120],
  [214, 150],
  [262, 112],
  [196, 92],
  [118, 152],
];

export interface PalaceRouteIllustrationProps {
  readonly places: readonly string[];
}

export function PalaceRouteIllustration({ places }: PalaceRouteIllustrationProps) {
  const shown = places.slice(0, STATIONS.length);
  const points = shown.map((_, index) => STATIONS[index]!);
  const route = points.map(([x, y], index) => `${index === 0 ? "M" : "L"}${x} ${y}`).join(" ");
  return (
    <svg
      aria-hidden="true"
      className="palace-route-art"
      fill="none"
      viewBox="0 -30 340 270"
      xmlns="http://www.w3.org/2000/svg"
    >
      <g className="palace-route-art__room">
        {/* floor */}
        <path d="M30 150 L170 70 L310 150 L170 230 Z" />
        {/* walls */}
        <path d="M30 150 L30 60 L170 -20 L170 70" />
        <path d="M170 70 L170 -20 L310 60 L310 150" />
        {/* door */}
        <path d="M62 132 L62 78 L92 61 L92 115" />
        {/* window */}
        <path d="M228 50 L228 20 L270 44 L270 74 Z M249 32 L249 62" />
        {/* desk */}
        <path d="M128 112 L160 94 L192 112 L160 130 Z M128 112 L128 126 M192 112 L192 126 M160 130 L160 144" />
        {/* bed */}
        <path d="M206 140 L250 116 L292 140 L248 164 Z M206 140 L206 154 L248 178 L292 154 L292 140 M248 164 L248 178" />
        {/* rug */}
        <path d="M84 176 L118 158 L152 176 L118 194 Z" />
      </g>
      {points.length > 1 ? <path className="palace-route-art__path" d={route} /> : null}
      {points.map(([x, y], index) => (
        <g className="palace-route-art__station" key={index}>
          <circle cx={x} cy={y} r="11" />
          <text x={x} y={y + 4} textAnchor="middle">
            {index + 1}
          </text>
          <text className="palace-route-art__label" x={x} y={y + 26} textAnchor="middle">
            {shown[index]}
          </text>
        </g>
      ))}
    </svg>
  );
}
