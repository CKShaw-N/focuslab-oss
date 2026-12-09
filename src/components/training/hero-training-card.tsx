import Link from "next/link";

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
  return (
    <article className="hero-training-card">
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
      >
        <Icon name="play" weight="fill" />
        开始训练
        <Icon name="arrow-right" />
      </Link>
    </article>
  );
}
