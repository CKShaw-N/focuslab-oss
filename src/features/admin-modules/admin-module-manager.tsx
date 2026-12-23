// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  Badge,
  Card,
  CardBody,
  CardHeader,
  ConfirmDialog,
  EmptyState,
  Icon,
  Input,
  LoadingState,
  Select,
} from "@/components/ui";
import {
  MODULE_CATEGORIES,
  MODULE_STATUSES,
  type ModuleDefinition,
  type ModuleMoveDirection,
  type ModuleRepository,
  type ModuleRepositorySnapshot,
} from "@/module-system";
import { createBrowserModuleRepository } from "@/services";

import { moduleCategoryLabels, moduleStatusLabels } from "./labels";
import { ModuleManagementCard } from "./module-management-card";
import { OperationLogList } from "./operation-log-list";
import {
  adminModuleCategoryFilterSchema,
  adminModuleSearchSchema,
  adminModuleStatusFilterSchema,
  type AdminModuleCategoryFilter,
  type AdminModuleStatusFilter,
} from "./schemas";

export interface AdminModuleManagerProps {
  readonly repository?: ModuleRepository;
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "发生未知错误";
}

export function AdminModuleManager({ repository }: AdminModuleManagerProps) {
  const repositoryRef = useRef<ModuleRepository | null>(null);
  const [snapshot, setSnapshot] = useState<ModuleRepositorySnapshot | null>(null);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState<AdminModuleCategoryFilter>("all");
  const [status, setStatus] = useState<AdminModuleStatusFilter>("all");
  const [busyModuleId, setBusyModuleId] = useState<string | null>(null);
  const [pendingUninstall, setPendingUninstall] = useState<ModuleDefinition | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const activeRepository = repository ?? createBrowserModuleRepository();
    repositoryRef.current = activeRepository;
    void activeRepository
      .load()
      .then((nextSnapshot) => {
        if (cancelled) return;
        setSnapshot(nextSnapshot);
        setError(null);
        setNotice(
          nextSnapshot.recoveredFromInvalidStorage
            ? "检测到无效的本地模块配置，已恢复为安全默认配置。"
            : null,
        );
      })
      .catch((loadError: unknown) => {
        if (!cancelled) setError(`无法加载模块配置：${errorMessage(loadError)}`);
      });

    return () => {
      cancelled = true;
      if (repositoryRef.current === activeRepository) repositoryRef.current = null;
    };
  }, [repository]);

  const runMutation = useCallback(
    async (
      moduleId: string,
      action: (activeRepository: ModuleRepository) => Promise<ModuleRepositorySnapshot>,
      successMessage: string,
    ) => {
      const activeRepository = repositoryRef.current;
      if (!activeRepository) return;

      setBusyModuleId(moduleId);
      setError(null);
      setNotice(null);
      try {
        const nextSnapshot = await action(activeRepository);
        setSnapshot(nextSnapshot);
        setNotice(successMessage);
      } catch (mutationError: unknown) {
        setError(`操作失败：${errorMessage(mutationError)}`);
      } finally {
        setBusyModuleId(null);
      }
    },
    [],
  );

  const filteredModules = useMemo(() => {
    if (!snapshot) return [];
    const query = search.trim().toLocaleLowerCase("zh-CN");

    return snapshot.modules.filter((module) => {
      const matchesSearch =
        query.length === 0 ||
        module.name.toLocaleLowerCase("zh-CN").includes(query) ||
        module.id.toLocaleLowerCase("en-US").includes(query);
      const matchesCategory = category === "all" || module.category === category;
      const matchesStatus = status === "all" || module.status === status;
      return matchesSearch && matchesCategory && matchesStatus;
    });
  }, [category, search, snapshot, status]);

  if (!snapshot && !error) {
    return <LoadingState label="正在加载模块配置" />;
  }

  if (!snapshot) {
    return (
      <div className="admin-module-manager__alert" role="alert">
        {error}
      </div>
    );
  }

  return (
    <div className="admin-module-manager">
      <section aria-label="模块统计" className="admin-module-summary">
        <Card className="admin-module-summary__card">
          <CardHeader>
            <div className="admin-module-summary__heading">
              <span className="admin-module-summary__icon">
                <Icon name="cube" size="lg" weight="fill" />
              </span>
              <Badge tone="primary">全部</Badge>
            </div>
            <h2>{snapshot.modules.length} 个模块</h2>
          </CardHeader>
        </Card>
        <Card className="admin-module-summary__card">
          <CardHeader>
            <div className="admin-module-summary__heading">
              <span className="admin-module-summary__icon admin-module-summary__icon--success">
                <Icon name="power" size="lg" weight="fill" />
              </span>
              <Badge tone="success">启用</Badge>
            </div>
            <h2>{snapshot.modules.filter((module) => module.enabled).length} 个</h2>
          </CardHeader>
        </Card>
        <Card className="admin-module-summary__card">
          <CardHeader>
            <div className="admin-module-summary__heading">
              <span className="admin-module-summary__icon admin-module-summary__icon--warning">
                <Icon name="warning-circle" size="lg" weight="fill" />
              </span>
              <Badge tone="warning">停用或卸载</Badge>
            </div>
            <h2>{snapshot.modules.filter((module) => !module.enabled).length} 个</h2>
          </CardHeader>
        </Card>
      </section>

      {notice ? (
        <div aria-live="polite" className="admin-module-manager__notice" role="status">
          {notice}
        </div>
      ) : null}
      {error ? (
        <div className="admin-module-manager__alert" role="alert">
          {error}
        </div>
      ) : null}

      <Card aria-labelledby="module-filters-title" className="admin-module-filter-card">
        <CardHeader>
          <div className="admin-module-section-heading">
            <span className="admin-module-section-heading__icon">
              <Icon name="funnel-simple" size="lg" weight="fill" />
            </span>
            <div>
              <h2 id="module-filters-title">查找模块</h2>
              <p>按名称、ID、分类或生命周期状态筛选。</p>
            </div>
          </div>
        </CardHeader>
        <CardBody className="admin-module-filters">
          <Input
            label="搜索"
            maxLength={100}
            placeholder="输入模块名称或 ID"
            type="search"
            value={search}
            onChange={(event) =>
              setSearch(adminModuleSearchSchema.parse(event.currentTarget.value))
            }
          />
          <Select
            label="分类"
            options={[
              { label: "全部分类", value: "all" },
              ...MODULE_CATEGORIES.map((value) => ({
                label: moduleCategoryLabels[value],
                value,
              })),
            ]}
            value={category}
            onChange={(event) =>
              setCategory(adminModuleCategoryFilterSchema.parse(event.currentTarget.value))
            }
          />
          <Select
            label="状态"
            options={[
              { label: "全部状态", value: "all" },
              ...MODULE_STATUSES.map((value) => ({
                label: moduleStatusLabels[value],
                value,
              })),
            ]}
            value={status}
            onChange={(event) =>
              setStatus(adminModuleStatusFilterSchema.parse(event.currentTarget.value))
            }
          />
        </CardBody>
      </Card>

      <section aria-label="模块列表" className="admin-module-list">
        {filteredModules.length === 0 ? (
          <EmptyState description="请修改搜索词或筛选条件。" title="没有匹配的模块" />
        ) : (
          filteredModules.map((module) => {
            const fullIndex = snapshot.modules.findIndex((item) => item.id === module.id);
            return (
              <ModuleManagementCard
                busy={busyModuleId !== null}
                index={fullIndex}
                key={module.id}
                module={module}
                total={snapshot.modules.length}
                onEnabledChange={(moduleId, enabled) =>
                  void runMutation(
                    moduleId,
                    (activeRepository) => activeRepository.setEnabled(moduleId, enabled),
                    enabled ? `已启用${module.name}` : `已停用${module.name}`,
                  )
                }
                onHomeVisibleChange={(moduleId, homeVisible) =>
                  void runMutation(
                    moduleId,
                    (activeRepository) => activeRepository.setHomeVisible(moduleId, homeVisible),
                    homeVisible
                      ? `已显示${module.name}的首页入口`
                      : `已隐藏${module.name}的首页入口`,
                  )
                }
                onMove={(moduleId: string, direction: ModuleMoveDirection) =>
                  void runMutation(
                    moduleId,
                    (activeRepository) => activeRepository.moveModule(moduleId, direction),
                    `已调整${module.name}的排序`,
                  )
                }
                onRequestUninstall={setPendingUninstall}
              />
            );
          })
        )}
      </section>

      <OperationLogList logs={snapshot.operationLogs} />

      <ConfirmDialog
        cancelLabel="取消"
        confirmLabel="确认卸载"
        description={
          pendingUninstall ? `卸载后将隐藏${pendingUninstall.name}，但不会删除历史数据。` : ""
        }
        isOpen={pendingUninstall !== null}
        title="确认卸载模块"
        tone="danger"
        onCancel={() => setPendingUninstall(null)}
        onConfirm={() => {
          const targetModule = pendingUninstall;
          setPendingUninstall(null);
          if (!targetModule) return;
          void runMutation(
            targetModule.id,
            (activeRepository) => activeRepository.uninstall(targetModule.id),
            `已卸载${targetModule.name}，历史数据引用仍保留`,
          );
        }}
      />
    </div>
  );
}
