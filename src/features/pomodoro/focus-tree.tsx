// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { TreeStage } from "./forest";

const LABELS = ["一颗种子", "冒出小芽", "长出叶子", "变成小树", "长成大树"] as const;

/** A small drawn tree that grows while the child focuses; it droops if the round is given up. */
export function FocusTree({
  stage,
  wilted = false,
}: {
  readonly stage: TreeStage;
  readonly wilted?: boolean;
}) {
  const label = wilted ? "小树蔫了" : LABELS[stage];
  return (
    <svg
      aria-label={label}
      className="focus-tree"
      data-stage={stage}
      data-wilted={wilted ? "true" : undefined}
      role="img"
      viewBox="0 0 64 64"
    >
      <ellipse className="focus-tree__soil" cx="32" cy="56" rx="18" ry="4" />
      {stage === 0 ? <ellipse className="focus-tree__seed" cx="32" cy="52" rx="4" ry="3" /> : null}
      {stage >= 1 ? (
        <path
          className="focus-tree__trunk"
          d={stage >= 3 ? "M32 56 L32 30" : stage === 2 ? "M32 56 L32 40" : "M32 56 L32 47"}
        />
      ) : null}
      {stage === 1 ? (
        <>
          <ellipse className="focus-tree__leaf" cx="28" cy="46" rx="4" ry="2.5" />
          <ellipse className="focus-tree__leaf" cx="36" cy="46" rx="4" ry="2.5" />
        </>
      ) : null}
      {stage === 2 ? <circle className="focus-tree__crown" cx="32" cy="36" r="9" /> : null}
      {stage === 3 ? <circle className="focus-tree__crown" cx="32" cy="26" r="13" /> : null}
      {stage === 4 ? (
        <>
          <circle className="focus-tree__crown" cx="32" cy="22" r="15" />
          <circle className="focus-tree__crown" cx="21" cy="30" r="9" />
          <circle className="focus-tree__crown" cx="43" cy="30" r="9" />
        </>
      ) : null}
    </svg>
  );
}

/** One small tree per finished round today, up to ten, then a count. */
export function ForestRow({ today, total }: { readonly today: number; readonly total: number }) {
  const shown = Math.min(today, 10);
  return (
    <div className="focus-forest" aria-label={`我的小森林：今天种了 ${today} 棵，一共 ${total} 棵`}>
      <span aria-hidden="true" className="focus-forest__trees">
        {Array.from({ length: shown }, (_, index) => (
          <svg className="focus-forest__tree" key={index} viewBox="0 0 16 20">
            <path d="M8 20 L8 11" />
            <circle cx="8" cy="8" r="6" />
          </svg>
        ))}
        {today > shown ? <span>+{today - shown}</span> : null}
      </span>
      <span>
        我的小森林：今天 {today} 棵 · 一共 {total} 棵
      </span>
    </div>
  );
}
