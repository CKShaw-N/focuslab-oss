"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { HeroTrainingCard } from "@/components/training";
import { Button, EmptyState, LoadingState, ProgressBar, StatCard } from "@/components/ui";
import { errorMessage as readableError } from "@/lib/error-message";
import type { ModuleRepository, ModuleRepositorySnapshot } from "@/module-system";
import { createBrowserModuleRepository, loadChildAccessSnapshot } from "@/services";

import { createDefaultChildAudience } from "./audience";
import { ChildModuleCard, moduleIcon } from "./child-module-card";
import { childAudienceSchema } from "./schemas";
import { selectChildHomeModules } from "./selectors";
import type { ChildAudience } from "./types";

export interface ChildHomeProps {
  readonly audience?: unknown;
  readonly repository?: ModuleRepository;
}

function errorMessage(error: unknown): string {
  return readableError(error, "发生未知错误");
}

export function ChildHome({ audience: audienceInput, repository }: ChildHomeProps) {
  const repositoryRef = useRef<ModuleRepository | null>(null);
  const [snapshot, setSnapshot] = useState<ModuleRepositorySnapshot | null>(null);
  const [audience, setAudience] = useState<ChildAudience | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loadAttempt, setLoadAttempt] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const activeRepository = repository ?? createBrowserModuleRepository();
    repositoryRef.current = activeRepository;

    const load = async () => {
      try {
        const fallbackAudience = createDefaultChildAudience(window.innerWidth);
        const nextAudience =
          audienceInput === undefined
            ? await loadChildAccessSnapshot().then((access) =>
                childAudienceSchema.parse({
                  age: access.child.age,
                  device: fallbackAudience.device,
                  parentAllowedModuleIds: access.modulePolicies
                    .filter((policy) => policy.authorized)
                    .map((policy) => policy.moduleId),
                }),
              )
            : childAudienceSchema.parse(audienceInput);
        const nextSnapshot = await activeRepository.load();
        if (!cancelled) {
          setAudience(nextAudience);
          setSnapshot(nextSnapshot);
          setError(null);
        }
      } catch (loadError: unknown) {
        if (!cancelled) setError(`无法加载训练入口：${errorMessage(loadError)}`);
      }
    };

    void load();
    const handleStorage = () => void load();
    window.addEventListener("storage", handleStorage);

    return () => {
      cancelled = true;
      window.removeEventListener("storage", handleStorage);
      if (repositoryRef.current === activeRepository) repositoryRef.current = null;
    };
  }, [audienceInput, loadAttempt, repository]);

  const modules = useMemo(
    () => (snapshot && audience ? selectChildHomeModules(snapshot.modules, audience) : []),
    [audience, snapshot],
  );
  const featuredModule = modules.find((model) => model.featured) ?? modules[0];
  const totalModuleCount = snapshot?.modules.length ?? modules.length;

  return (
    <div className="child-home">
      <section className="child-home-hero" aria-labelledby="child-home-title">
        {snapshot && !error ? (
          <div className="child-home-status" aria-label="今日训练概况">
            <ProgressBar label="可用训练" max={totalModuleCount} value={modules.length} />
            <StatCard icon="check-circle" label="训练已就绪" value={modules.length} />
            <StatCard
              icon="target"
              label="推荐起点"
              value={featuredModule?.module.name ?? "待更新"}
            />
          </div>
        ) : null}

        <div className="child-home-workspace">
          {featuredModule ? (
            <HeroTrainingCard
              description={featuredModule.module.description ?? ""}
              eyebrow={`欢迎来到今天的学习空间 · ${modules.length} 个训练已准备`}
              href={featuredModule.module.route}
              intro="聪明训练，为你的明亮未来。"
              icon={moduleIcon(featuredModule.module.id)}
              moduleCount={modules.length}
              supportingText="从推荐开始，或选择任意训练。入口会随家长与平台配置自动更新。"
              title={featuredModule.module.name}
            />
          ) : null}

          <div aria-labelledby="modules-title" className="child-training-map" id="training-modules">
            <div className="child-training-map__header">
              <h2 id="modules-title">全部训练模块</h2>
              <p>选择一个训练，保持稳定节奏，完成今天的一小步。</p>
            </div>
            {!snapshot && !error ? (
              <LoadingState label="正在准备训练入口" />
            ) : error ? (
              <div className="child-home__alert" role="alert">
                <p>{error}</p>
                <Button
                  variant="secondary"
                  onClick={() => {
                    setError(null);
                    setLoadAttempt((attempt) => attempt + 1);
                  }}
                >
                  重新加载
                </Button>
              </div>
            ) : modules.length === 0 ? (
              <EmptyState
                description="请让家长检查模块是否启用，或稍后再来看看。"
                title="现在没有可用的训练"
              />
            ) : (
              <div className="child-module-grid">
                {modules.map((model) => (
                  <ChildModuleCard key={model.module.id} model={model} />
                ))}
              </div>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
