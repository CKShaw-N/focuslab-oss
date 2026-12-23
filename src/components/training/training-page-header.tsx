// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import Link from "next/link";
import type { MouseEvent, ReactNode } from "react";

import { Icon } from "@/components/ui";
import type { AppIconName } from "@/types/icon";

import { ReadAloudButton } from "./read-aloud-button";

export interface TrainingPageHeaderProps {
  /** Short lime tag above the title, like the tags on the home cards. */
  readonly eyebrow?: string;
  readonly title: string;
  readonly titleId?: string;
  readonly description?: ReactNode;
  readonly icon: AppIconName;
  /** Quiet actions next to the back link, such as a settings button. */
  readonly actions?: ReactNode;
  /** Small facts under the description, such as "本地存储". */
  readonly meta?: readonly { readonly icon: AppIconName; readonly label: string }[];
  readonly hidden?: boolean;
  /** Lets a page ask before leaving with unsaved work; call preventDefault to stay. */
  readonly onBack?: (event: MouseEvent<HTMLAnchorElement>) => void;
}

/** One header for every training page, in the home page's style. */
export function TrainingPageHeader({
  actions,
  description,
  eyebrow,
  hidden,
  icon,
  meta,
  onBack,
  title,
  titleId,
}: TrainingPageHeaderProps) {
  return (
    <header className="training-header" hidden={hidden}>
      <div className="training-header__top">
        {eyebrow ? <span className="training-header__eyebrow">{eyebrow}</span> : <span />}
        <div className="training-header__actions">
          {actions}
          <Link
            aria-label="返回学习首页"
            className="training-header__back"
            href="/child"
            {...(onBack ? { onClick: onBack } : {})}
          >
            <Icon name="arrow-left" />
            <span>返回首页</span>
          </Link>
        </div>
      </div>
      <div className="training-header__title">
        <span aria-hidden="true" className="training-header__icon">
          <Icon name={icon} />
        </span>
        <h1 id={titleId}>{title}</h1>
      </div>
      {description ? (
        <p className="training-header__description">
          {description}
          {typeof description === "string" ? <ReadAloudButton text={description} /> : null}
        </p>
      ) : null}
      {meta && meta.length > 0 ? (
        <ul className="training-header__meta">
          {meta.map((item) => (
            <li key={item.label}>
              <Icon name={item.icon} size="sm" />
              {item.label}
            </li>
          ))}
        </ul>
      ) : null}
    </header>
  );
}

export interface TrainingAboutProps {
  readonly children: ReactNode;
  readonly summary?: string;
}

/** Background notes (storage, scoring, sources) tucked behind one quiet line. */
export function TrainingAbout({ children, summary = "关于这个训练" }: TrainingAboutProps) {
  return (
    <details className="training-about">
      <summary>
        <Icon name="info" />
        {summary}
      </summary>
      <div className="training-about__body">{children}</div>
    </details>
  );
}

export interface TrainingFoldProps {
  readonly title: string;
  /** A short fact next to the title, like a count. */
  readonly hint?: string;
  readonly icon?: AppIconName;
  readonly className?: string;
  /** Holds the row open while something inside needs an answer. */
  readonly open?: boolean;
  readonly children: ReactNode;
}

/** Secondary sections (records, backups) closed by default behind one row. */
export function TrainingFold({ children, className, hint, icon, open, title }: TrainingFoldProps) {
  return (
    <details
      className={className ? `training-fold ${className}` : "training-fold"}
      {...(open ? { open: true } : {})}
    >
      <summary>
        {icon ? <Icon name={icon} /> : null}
        <span className="training-fold__title">{title}</span>
        {hint ? <span className="training-fold__hint">{hint}</span> : null}
        <Icon className="training-fold__caret" name="caret-down" />
      </summary>
      <div className="training-fold__body">{children}</div>
    </details>
  );
}
