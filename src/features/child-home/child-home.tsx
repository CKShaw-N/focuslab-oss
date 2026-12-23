// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useEffect, useMemo, useRef, useState } from "react";

import { HeroTrainingCard } from "@/components/training";
import { todayHref } from "@/components/training/today-sequence";
import { Button, EmptyState, LoadingState } from "@/components/ui";
import { errorMessage as readableError } from "@/lib/error-message";
import type { ModuleRepository, ModuleRepositorySnapshot } from "@/module-system";
import { createBrowserModuleRepository, loadChildAccessSnapshot } from "@/services";

import { createDefaultChildAudience } from "./audience";
import { ChildModuleCard, moduleIcon } from "./child-module-card";
import { childAudienceSchema } from "./schemas";
import { selectChildHomeModules } from "./selectors";
import {
  practiceStreak,
  practiceWeek,
  readPracticeDays,
  restCardMessage,
  type PracticeStreak,
  type WeekDay,
} from "./practice-days";
import { buildTodayPlan, nextTodayItem, type TodayPlanInput } from "./today-plan";
import { TodayPlan } from "./today-plan-view";
import { countDueFlashcards } from "./due-flashcards";
import { MyProgress } from "./my-progress";
import { readAllModuleUsage } from "./training-usage";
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
  const [parentTasks, setParentTasks] = useState<TodayPlanInput["parentTasks"]>([]);
  const [usedMinutes, setUsedMinutes] = useState<Readonly<Record<string, number>>>({});
  const [streak, setStreak] = useState<PracticeStreak>({ days: 0, practisedToday: false });
  const [week, setWeek] = useState<readonly WeekDay[]>([]);
  const [restLine, setRestLine] = useState<string | null>(null);
  const [dueCards, setDueCards] = useState(0);

  useEffect(() => {
    let cancelled = false;
    const activeRepository = repository ?? createBrowserModuleRepository();
    repositoryRef.current = activeRepository;

    const load = async () => {
      try {
        const fallbackAudience = createDefaultChildAudience(window.innerWidth);
        const nextAudience =
          audienceInput === undefined
            ? await loadChildAccessSnapshot().then((access) => {
                if (!cancelled) {
                  setParentTasks(
                    access.tasks
                      .filter((task) => !task.completed)
                      .map(({ moduleId, targetMinutes, title }) => ({
                        moduleId,
                        targetMinutes,
                        title,
                      })),
                  );
                }
                return childAudienceSchema.parse({
                  age: access.child.age,
                  device: fallbackAudience.device,
                  parentAllowedModuleIds: access.modulePolicies
                    .filter((policy) => policy.authorized)
                    .map((policy) => policy.moduleId),
                });
              })
            : childAudienceSchema.parse(audienceInput);
        const nextSnapshot = await activeRepository.load();
        if (!cancelled) {
          try {
            const now = Date.now();
            const practiceDays = readPracticeDays(window.localStorage);
            const nextStreak = practiceStreak(practiceDays, now);
            setStreak(nextStreak);
            setWeek(practiceWeek(practiceDays, now));
            setRestLine(restCardMessage(nextStreak, now));
            void countDueFlashcards(window.localStorage, new Date(now)).then((count) => {
              if (!cancelled) setDueCards(count);
            });
            const usage = readAllModuleUsage(window.localStorage, now);
            setUsedMinutes(
              Object.fromEntries(
                Object.entries(usage).map(([id, entry]) => [id, entry.usedTodayMinutes]),
              ),
            );
          } catch {
            setUsedMinutes({});
          }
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
  const plan = useMemo(
    () =>
      buildTodayPlan({
        modules: modules.map((model) => ({ id: model.module.id, name: model.module.name })),
        parentTasks,
        usedMinutes,
        dueCards,
      }),
    [dueCards, modules, parentTasks, usedMinutes],
  );
  const next = nextTodayItem(plan);
  const featuredModule =
    (next && modules.find((model) => model.module.id === next.moduleId)) ??
    modules.find((model) => model.featured) ??
    modules[0];

  return (
    <div className="child-home">
      <section className="child-home-hero" aria-labelledby="child-home-title">
        {snapshot && !error && plan.length > 0 ? (
          <TodayPlan plan={plan} restLine={restLine} streak={streak} week={week} />
        ) : null}

        <div className="child-home-workspace">
          {featuredModule ? (
            <HeroTrainingCard
              description={featuredModule.module.description ?? ""}
              eyebrow={next ? "下一个推荐" : "今天的计划都完成了，想玩什么都可以"}
              href={
                next && next.moduleId === featuredModule.module.id
                  ? todayHref(
                      next.moduleId,
                      plan.map((entry) => entry.moduleId),
                    )
                  : featuredModule.module.route
              }
              intro="聪明训练，为你的明亮未来。"
              icon={moduleIcon(featuredModule.module.id)}
              moduleCount={modules.length}
              supportingText="从推荐开始，或者在“全部训练”里选一个想玩的。"
              title={featuredModule.module.name}
            />
          ) : null}

          <div aria-labelledby="modules-title" className="child-training-map" id="training-modules">
            <div className="child-training-map__header">
              <h2 id="modules-title">全部训练</h2>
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
                description="请家长帮忙打开训练，或者稍后再来看看。"
                title="现在没有可用的训练"
              />
            ) : (
              <div className="child-module-grid">
                {modules.map((model) => (
                  <ChildModuleCard
                    key={model.module.id}
                    model={{
                      ...model,
                      featured: model.module.id === featuredModule?.module.id,
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        </div>
        {snapshot && !error ? <MyProgress /> : null}
      </section>
    </div>
  );
}
