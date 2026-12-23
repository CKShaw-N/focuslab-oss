// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import Link from "next/link";

import { Badge, Icon } from "@/components/ui";
import type { BadgeProps } from "@/components/ui";
import type { AppIconName } from "@/types/icon";

export interface ModuleCardProps {
  readonly badge: string;
  readonly badgeTone?: BadgeProps["tone"];
  readonly description: string;
  readonly featured?: boolean;
  readonly href: string;
  readonly icon: AppIconName;
  readonly title: string;
  readonly inDevelopment?: boolean;
}

export function ModuleCard({
  badge,
  badgeTone = "neutral",
  description,
  featured = false,
  href,
  icon,
  title,
  inDevelopment = false,
}: ModuleCardProps) {
  return (
    <Link
      aria-label={inDevelopment ? `${title}（开发中）` : `开始${title}`}
      className="module-card"
      data-featured={featured ? "true" : undefined}
      href={href}
    >
      <span aria-hidden="true" className="module-card__icon">
        <Icon name={icon} size="lg" />
      </span>
      <span className="module-card__content">
        <Badge tone={badgeTone}>{badge}</Badge>
        <strong className="module-card__title" role="heading" aria-level={3}>
          {title}
        </strong>
        <span className="module-card__description">{description}</span>
      </span>
      <span className="module-card__action" aria-hidden="true">
        <Icon name={inDevelopment ? "info" : "play"} />
        <span>{inDevelopment ? "了解模块" : "开始训练"}</span>
        <Icon name="arrow-right" />
      </span>
    </Link>
  );
}
