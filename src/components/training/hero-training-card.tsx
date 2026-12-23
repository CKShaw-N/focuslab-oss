// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { Badge, Icon } from "@/components/ui";
import type { AppIconName } from "@/types/icon";

export interface HeroTrainingCardProps {
  readonly description: string;
  readonly eyebrow: string;
  readonly href: string;
  readonly intro: string;
  readonly icon: AppIconName;
  readonly moduleCount: number;
  readonly supportingText: string;
  readonly title: string;
}

const PHONE_QUERY = "(max-width: 48rem)";

/**
 * On phones the card fills the first screen. Once its start button scrolls out of
 * view, it folds up into a slim bar under the top navigation that keeps the
 * recommended training one tap away.
 */
export function HeroTrainingCard({
  description,
  eyebrow,
  href,
  intro,
  icon,
  moduleCount,
  supportingText,
  title,
}: HeroTrainingCardProps) {
  const cardRef = useRef<HTMLElement>(null);
  const actionRef = useRef<HTMLAnchorElement>(null);
  const [folded, setFolded] = useState(false);

  useEffect(() => {
    const card = cardRef.current;
    const action = actionRef.current;
    if (!card || !action || typeof window === "undefined") return;

    const header = document.querySelector<HTMLElement>(".top-navigation");
    const measure = () => {
      const headerHeight = header?.offsetHeight ?? 0;
      document.documentElement.style.setProperty("--child-header-height", `${headerHeight}px`);
      const cardTop = card.getBoundingClientRect().top + window.scrollY;
      card.style.setProperty("--hero-first-screen-offset", `${Math.round(cardTop) + 16}px`);
    };
    measure();
    window.addEventListener("resize", measure);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== "undefined") {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry) return;
          const phone = window.matchMedia?.(PHONE_QUERY).matches ?? false;
          // Folded only once the button has gone up past the top bar, not when it is
          // still below the fold.
          const topEdge = entry.rootBounds?.top ?? 0;
          setFolded(phone && !entry.isIntersecting && entry.boundingClientRect.top < topEdge);
        },
        { rootMargin: `-${header?.offsetHeight ?? 0}px 0px 0px 0px` },
      );
      observer.observe(action);
    }

    return () => {
      window.removeEventListener("resize", measure);
      observer?.disconnect();
    };
  }, []);

  return (
    <>
      <article className="hero-training-card" ref={cardRef}>
        <div className="hero-training-card__intro">
          <span>{eyebrow}</span>
          <h1 id="child-home-title">{intro}</h1>
          <p>{supportingText}</p>
        </div>
        <div className="hero-training-card__icon" aria-hidden="true">
          <Icon name={icon} size="xl" />
        </div>
        <div className="hero-training-card__content">
          <Badge tone="primary">今日推荐训练</Badge>
          <h2>{title}</h2>
          <p>{description}</p>
          <div className="hero-training-card__meta">
            <span>
              <strong>{moduleCount}</strong>
              项训练已就绪
            </span>
            <span>
              <strong>10</strong>
              分钟建议时长
            </span>
          </div>
        </div>
        <Link
          aria-label={`继续今日推荐：${title}`}
          className="hero-training-card__action"
          href={href}
          ref={actionRef}
        >
          <Icon name="play" weight="fill" />
          开始训练
          <Icon name="arrow-right" />
        </Link>
      </article>
      <div
        aria-hidden={!folded}
        className="hero-training-bar"
        data-folded={folded ? "true" : "false"}
        inert={!folded}
      >
        <span className="hero-training-bar__icon" aria-hidden="true">
          <Icon name={icon} />
        </span>
        <span className="hero-training-bar__text">
          <small>今日推荐</small>
          <strong>{title}</strong>
        </span>
        <Link className="hero-training-bar__action" href={href} tabIndex={folded ? 0 : -1}>
          <Icon name="play" weight="fill" />
          开始
        </Link>
      </div>
    </>
  );
}
