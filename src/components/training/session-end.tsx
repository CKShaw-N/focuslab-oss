// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import Link from "next/link";
import type { ReactNode } from "react";

import { Button, Icon } from "@/components/ui";

import { NextInToday } from "./next-in-today";
import { StreakCheer } from "./streak-cheer";

export interface SessionEndProps {
  /** Big friendly line, e.g. "做完啦！". */
  readonly title?: string;
  /** One child-friendly result line, e.g. "比上次快了 3 秒". */
  readonly highlight: ReactNode;
  /** Two or three short facts, e.g. time and correct answers. */
  readonly facts?: readonly { readonly label: string; readonly value: ReactNode }[];
  /** Save state shown in one quiet line; null hides it. */
  readonly saveState?: "saving" | "saved" | "failed" | null;
  readonly onRetrySave?: () => void;
  /** What the saved line says, e.g. 学习记录已自动保存. */
  readonly savedLabel?: string;
  /** Leave out when there is nothing to do again right now; only 回首页 is shown. */
  readonly onAgain?: () => void;
  readonly againLabel?: string;
  readonly againDisabled?: boolean;
  /** Extra detail for grown-ups, tucked under 看详细成绩. */
  readonly details?: ReactNode;
  readonly titleId?: string;
  /** One more quiet action under the two big buttons, e.g. 重练本轮错题. */
  readonly extraAction?: ReactNode;
}

/** The same end-of-round screen for every training: a cheer, one line, two big buttons. */
export function SessionEnd({
  againDisabled = false,
  againLabel = "再来一次",
  details,
  facts = [],
  highlight,
  onAgain,
  onRetrySave,
  saveState = null,
  savedLabel = "成绩已自动保存",
  title = "做完啦！",
  titleId,
  extraAction,
}: SessionEndProps) {
  return (
    <section className="session-end" aria-labelledby={titleId}>
      <div className="session-end__hero">
        <span className="session-end__badge" aria-hidden="true">
          <Icon name="check-circle" weight="fill" />
        </span>
        <h2 id={titleId}>{title}</h2>
        <p className="session-end__highlight">{highlight}</p>
        <StreakCheer />
        {facts.length > 0 ? (
          <dl className="session-end__facts">
            {facts.map((fact) => (
              <div key={fact.label}>
                <dt>{fact.label}</dt>
                <dd>{fact.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}
        <div className="session-end__actions" data-single={onAgain ? undefined : "true"}>
          {onAgain ? (
            <Button className="session-end__again" disabled={againDisabled} onClick={onAgain}>
              <Icon name="arrow-counter-clockwise" />
              {againLabel}
            </Button>
          ) : null}
          <Link className="button button--secondary button--lg session-end__home" href="/child">
            <span>
              <Icon name="house" />
              回首页
            </span>
          </Link>
        </div>
        <NextInToday />
        {extraAction ? <div className="session-end__extra">{extraAction}</div> : null}
        {saveState === "saving" ? (
          <p className="session-end__save" role="status">
            正在保存…
          </p>
        ) : saveState === "saved" ? (
          <p className="session-end__save" role="status">
            {savedLabel}
          </p>
        ) : saveState === "failed" ? (
          <p className="session-end__save session-end__save--failed" role="alert">
            保存没成功。
            {onRetrySave ? (
              <Button size="sm" variant="quiet" onClick={onRetrySave}>
                再试一次
              </Button>
            ) : null}
          </p>
        ) : null}
      </div>
      {details ? (
        <details className="session-end__details">
          <summary>看详细成绩</summary>
          <div>{details}</div>
        </details>
      ) : null}
      {/* The training coach puts its round-end card here, under the buttons. */}
      <div className="coach-slot" data-coach-slot="" />
    </section>
  );
}
