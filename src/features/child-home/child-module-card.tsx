import { ModuleCard } from "@/components/training";
import { isModuleInDevelopment } from "@/modules/development-status";
import type { AppIconName } from "@/types/icon";
import type { ChildModuleCardModel } from "./types";
import { childModuleCategoryLabels } from "./labels";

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

export function ChildModuleCard({ model }: ChildModuleCardProps) {
  const { module } = model;

  return (
    <ModuleCard
      inDevelopment={isModuleInDevelopment(module.id)}
      badge={
        isModuleInDevelopment(module.id)
          ? "开发中"
          : model.featured
            ? "推荐"
            : childModuleCategoryLabels[module.category]
      }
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

export { moduleIcon };
