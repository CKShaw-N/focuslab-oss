// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { ModuleCard } from "@/components/training";
import { isModuleInDevelopment } from "@/modules/development-status";
import type { AppIconName } from "@/types/icon";
import type { ChildModuleCardModel } from "./types";
import { childModuleCategoryLabels } from "./labels";
import { trainingGroupLabel } from "@/features/training-coach/groups";

export interface ChildModuleCardProps {
  readonly model: ChildModuleCardModel;
}

function moduleIcon(moduleId: string): AppIconName {
  switch (moduleId) {
    case "schulte-grid":
      return "grid-nine";
    case "language-learning":
      return "book-open-text";
    case "flashcards":
      return "cards-three";
    case "number-memory":
      return "brain";
    case "arithmetic":
      return "calculator";
    case "memory-palace":
      return "castle-turret";
    default:
      return "puzzle-piece";
  }
}

/** Shows which training group a module is in, so the child can switch between the two. */
function moduleBadge(model: ChildModuleCardModel): string {
  const { module } = model;
  if (isModuleInDevelopment(module.id)) return "开发中";
  const group = trainingGroupLabel(module.id) ?? childModuleCategoryLabels[module.category];
  return model.featured ? `推荐 · ${group}` : group;
}

export function ChildModuleCard({ model }: ChildModuleCardProps) {
  const { module } = model;

  return (
    <ModuleCard
      inDevelopment={isModuleInDevelopment(module.id)}
      badge={moduleBadge(model)}
      badgeTone={model.featured ? "primary" : "neutral"}
      description={
        isModuleInDevelopment(module.id)
          ? "训练功能尚未开放，敬请期待。"
          : (module.description ?? "")
      }
      featured={model.featured}
      href={module.route}
      icon={moduleIcon(module.id)}
      title={module.name}
    />
  );
}

export { moduleBadge, moduleIcon };
