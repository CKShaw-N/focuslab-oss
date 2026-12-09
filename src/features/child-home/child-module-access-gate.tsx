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
        let availability: ChildModuleAvailability = moduleDefinition
          ? getChildModuleAvailability(moduleDefinition, audience)
          : { accessible: false, reason: "not-installed" };
        const policy = accessSnapshot ? findModulePolicy(accessSnapshot, moduleId) : null;
        if (availability.accessible && accessSnapshot) {
          const decision = policy
            ? evaluateTrainingAccess(policy, {
                moduleId,
                nowMs: Date.now(),
                usedTodayMinutes: 0,
              })
            : ({ allowed: false, reason: "module-not-authorized" } as const);
          if (!decision.allowed) {
            availability = {
              accessible: false,
              reason:
                decision.reason === "outside-available-time"
                  ? "outside-available-time"
                  : "parent-restricted",
            };
          }
        }

        if (!cancelled) setState({ audience, availability, module: moduleDefinition, policy });
      } catch (loadError: unknown) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : "无法验证模块访问权限");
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
        {children}
      </ChildTrainingPermissionProvider>
    );
  }

  return (
    <section className="child-module-placeholder">
      <PixelModuleArt
        className="child-module-placeholder__image"
        moduleId={state.module.id}
      />
      <div>
        <Badge tone="warning">开发中 · 尚未开放</Badge>
        <h1>{state.module.name}</h1>
        <p>{state.module.description}</p>
        <p>此模块尚未开放训练内容，请返回首页选择其他可用训练。</p>
        <Link className="child-module-placeholder__back" href="/child">
          返回学习首页
        </Link>
      </div>
    </section>
  );
}
