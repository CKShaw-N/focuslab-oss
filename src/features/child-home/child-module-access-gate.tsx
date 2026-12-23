// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { PixelModuleArt } from "@/components/training/pixel-module-art";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";

import { Badge, Icon } from "@/components/ui";
import { TrainingAccessLoading } from "./training-access-loading";
import { moduleIdSchema, type ModuleDefinition, type ModuleRepository } from "@/module-system";
import { createBrowserModuleRepository, loadChildAccessSnapshot } from "@/services";
import { evaluateTrainingAccess, findModulePolicy, type ModuleAccessPolicy } from "@/permissions";

import { createDefaultChildAudience } from "./audience";
import { childModuleRestrictionLabels } from "./labels";
import { childAudienceSchema } from "./schemas";
import { getChildModuleAvailability } from "./selectors";
import type { ChildAudience, ChildModuleAvailability } from "./types";
import { ChildTrainingPermissionProvider } from "./child-training-permission-context";
import { errorMessage } from "@/lib/error-message";
import { TrainingTimeGuard, trainingTimeBlock } from "./training-time-guard";
import { readModuleUsage } from "./training-usage";
import {
  TrainingCoach,
  otherTrainingGroup,
  trainingGroupOf,
  type CoachModuleLink,
} from "@/features/training-coach";
import { isModuleInDevelopment } from "@/modules/development-status";

export interface ChildModuleAccessGateProps {
  readonly audience?: unknown;
  readonly children?: ReactNode;
  readonly moduleId: unknown;
  readonly repository?: ModuleRepository;
}

interface AccessState {
  readonly audience: ChildAudience;
  readonly availability: ChildModuleAvailability;
  readonly module: ModuleDefinition | null;
  readonly policy: ModuleAccessPolicy | null;
  readonly sessionBlock: string | null;
  /** Modules of the other training group the child can open, for the coach's switch suggestion. */
  readonly otherGroupModules: readonly CoachModuleLink[];
}

function otherGroupModulesFor(
  moduleId: string,
  modules: readonly ModuleDefinition[],
  audience: ChildAudience,
): CoachModuleLink[] {
  const group = trainingGroupOf(moduleId);
  if (!group) return [];
  const target = otherTrainingGroup(group);
  return modules
    .filter(
      (candidate) =>
        trainingGroupOf(candidate.id) === target &&
        !isModuleInDevelopment(candidate.id) &&
        getChildModuleAvailability(candidate, audience).accessible,
    )
    .map((candidate) => ({ id: candidate.id, name: candidate.name, route: candidate.route }));
}

export function ChildModuleAccessGate({
  audience: audienceInput,
  children,
  moduleId: moduleIdInput,
  repository,
}: ChildModuleAccessGateProps) {
  const [state, setState] = useState<AccessState | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const load = async () => {
      try {
        const moduleId = moduleIdSchema.parse(moduleIdInput);
        const fallbackAudience = createDefaultChildAudience(window.innerWidth);
        const accessSnapshot = audienceInput === undefined ? await loadChildAccessSnapshot() : null;
        const audience = accessSnapshot
          ? childAudienceSchema.parse({
              age: accessSnapshot.child.age,
              device: fallbackAudience.device,
              parentAllowedModuleIds: accessSnapshot.modulePolicies
                .filter((policy) => policy.authorized)
                .map((policy) => policy.moduleId),
            })
          : childAudienceSchema.parse(audienceInput ?? fallbackAudience);
        const snapshot = await (repository ?? createBrowserModuleRepository()).load();
        const moduleDefinition =
          snapshot.modules.find((candidate) => candidate.id === moduleId) ?? null;
        let sessionBlock: string | null = null;
        let availability: ChildModuleAvailability = moduleDefinition
          ? getChildModuleAvailability(moduleDefinition, audience)
          : { accessible: false, reason: "not-installed" };
        const policy = accessSnapshot ? findModulePolicy(accessSnapshot, moduleId) : null;
        if (availability.accessible && accessSnapshot) {
          const nowMs = Date.now();
          const usage = readModuleUsage(window.localStorage, moduleId, nowMs);
          const decision = policy
            ? evaluateTrainingAccess(policy, {
                moduleId,
                nowMs,
                usedTodayMinutes: Math.min(usage.usedTodayMinutes, 1_440),
              })
            : ({ allowed: false, reason: "module-not-authorized" } as const);
          if (!decision.allowed) {
            availability = {
              accessible: false,
              reason:
                decision.reason === "outside-available-time"
                  ? "outside-available-time"
                  : decision.reason === "daily-limit-reached"
                    ? "daily-limit-reached"
                    : "parent-restricted",
            };
          } else if (policy && trainingTimeBlock(policy, moduleId, usage, nowMs)) {
            // Still inside a session that already used its time: ask for a break first.
            sessionBlock = trainingTimeBlock(policy, moduleId, usage, nowMs);
          }
        }

        if (!cancelled) {
          setState({
            audience,
            availability,
            module: moduleDefinition,
            policy,
            sessionBlock,
            otherGroupModules: otherGroupModulesFor(moduleId, snapshot.modules, audience),
          });
        }
      } catch (loadError: unknown) {
        if (!cancelled) {
          setError(errorMessage(loadError, "暂时打不开这个训练"));
        }
      }
    };

    void load();
    return () => {
      cancelled = true;
    };
  }, [audienceInput, moduleIdInput, repository]);

  if (!state && !error) return <TrainingAccessLoading />;

  if (error || !state || !state.availability.accessible || !state.module) {
    const reason = state?.availability.reason;
    const description =
      reason && reason !== "available"
        ? childModuleRestrictionLabels[reason]
        : "这个训练目前不可用";

    return (
      <section className="child-module-placeholder child-module-placeholder--restricted">
        <span className="child-module-placeholder__lock">
          <Icon name="warning-circle" size="xl" weight="fill" />
        </span>
        <Badge tone="warning">暂时不能进入</Badge>
        <h1>{description}</h1>
        <p>训练内容没有被打开，也不会产生任何训练记录。</p>
        <Link className="child-module-placeholder__back" href="/child">
          返回学习首页
        </Link>
      </section>
    );
  }

  if (children) {
    return (
      <ChildTrainingPermissionProvider policy={state.policy}>
        <TrainingTimeGuard
          initialBlock={state.sessionBlock}
          moduleId={state.module.id}
          policy={state.policy}
        >
          {children}
          <TrainingCoach
            moduleId={state.module.id}
            otherGroupModules={state.otherGroupModules}
            sessionLimitMinutes={state.policy?.sessionMinutes ?? null}
          />
        </TrainingTimeGuard>
      </ChildTrainingPermissionProvider>
    );
  }

  return (
    <section className="child-module-placeholder">
      <PixelModuleArt className="child-module-placeholder__image" moduleId={state.module.id} />
      <div>
        <Badge tone="warning">开发中 · 尚未开放</Badge>
        <h1>{state.module.name}</h1>
        <p>{state.module.description}</p>
        <p>这个训练还在准备中，先回首页玩别的吧。</p>
        <Link className="child-module-placeholder__back" href="/child">
          返回学习首页
        </Link>
      </div>
    </section>
  );
}
