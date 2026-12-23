// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { isModuleInDevelopment } from "@/modules/development-status";
import Link from "next/link";

import {
  Badge,
  Button,
  Card,
  CardBody,
  CardFooter,
  CardHeader,
  Icon,
  Switch,
} from "@/components/ui";
import type { ModuleDefinition, ModuleMoveDirection } from "@/module-system";

import {
  moduleCategoryLabels,
  moduleDeviceLabels,
  modulePermissionLabels,
  moduleStatusLabels,
} from "./labels";

export interface ModuleManagementCardProps {
  readonly module: ModuleDefinition;
  readonly index: number;
  readonly total: number;
  readonly busy: boolean;
  readonly onEnabledChange: (moduleId: string, enabled: boolean) => void;
  readonly onHomeVisibleChange: (moduleId: string, homeVisible: boolean) => void;
  readonly onMove: (moduleId: string, direction: ModuleMoveDirection) => void;
  readonly onRequestUninstall: (module: ModuleDefinition) => void;
}

function statusTone(status: ModuleDefinition["status"]): "success" | "warning" | "danger" {
  if (status === "installed-active") return "success";
  if (status === "uninstalled") return "danger";
  return "warning";
}

export function ModuleManagementCard({
  busy,
  index,
  module,
  onEnabledChange,
  onHomeVisibleChange,
  onMove,
  onRequestUninstall,
  total,
}: ModuleManagementCardProps) {
  const isUninstalled = module.status === "uninstalled";

  return (
    <Card aria-labelledby={`${module.id}-title`} className="module-management-card">
      <CardHeader className="module-management-card__header">
        <div className="module-management-card__identity">
          <span className="module-management-card__icon">
            <Icon name="puzzle-piece" size="xl" weight="fill" />
          </span>
          <div>
            <div className="module-management-card__badges">
              {isModuleInDevelopment(module.id) ? (
                <Badge tone="warning">开发中 · 尚未开放</Badge>
              ) : null}
              <Badge tone={statusTone(module.status)}>{moduleStatusLabels[module.status]}</Badge>
              <Badge>{moduleCategoryLabels[module.category]}</Badge>
              {!module.removable ? <Badge tone="primary">核心模块</Badge> : null}
            </div>
            <h2 id={`${module.id}-title`}>{module.name}</h2>
            <p>
              <code>{module.id}</code> · v{module.version}
            </p>
          </div>
        </div>
        <div aria-label={`${module.name}排序控制`} className="module-management-card__order">
          <span>顺序 {module.order}</span>
          <div className="inline-actions">
            <Button
              aria-label={`上移${module.name}`}
              disabled={busy || index === 0}
              size="sm"
              variant="ghost"
              onClick={() => onMove(module.id, "up")}
            >
              <Icon name="arrow-up" size="sm" />
              上移
            </Button>
            <Button
              aria-label={`下移${module.name}`}
              disabled={busy || index === total - 1}
              size="sm"
              variant="ghost"
              onClick={() => onMove(module.id, "down")}
            >
              <Icon name="arrow-down" size="sm" />
              下移
            </Button>
          </div>
        </div>
      </CardHeader>

      <CardBody className="module-management-card__body">
        <p>{module.description}</p>
        <div className="module-management-card__switches">
          <Switch
            checked={module.enabled}
            description="决定模块是否可以被系统使用"
            disabled={busy || isUninstalled}
            label="启用模块"
            onCheckedChange={(enabled) => onEnabledChange(module.id, enabled)}
          />
          <Switch
            checked={module.homeVisible}
            description="只控制未来儿童首页是否显示入口"
            disabled={busy || isUninstalled}
            label="首页显示"
            onCheckedChange={(homeVisible) => onHomeVisibleChange(module.id, homeVisible)}
          />
        </div>

        <details className="module-management-card__details">
          <summary>
            <Icon name="info" />
            <span>查看模块详情</span>
          </summary>
          <dl>
            <div>
              <dt>路由</dt>
              <dd>
                <code>{module.route}</code>
              </dd>
            </div>
            <div>
              <dt>适用年龄</dt>
              <dd>
                {module.minAge}–{module.maxAge} 岁
              </dd>
            </div>
            <div>
              <dt>支持设备</dt>
              <dd>
                {module.supportedDevices.map((device) => moduleDeviceLabels[device]).join("、")}
              </dd>
            </div>
            <div>
              <dt>权限</dt>
              <dd>
                {module.permissions
                  .map((permission) => modulePermissionLabels[permission])
                  .join("、")}
              </dd>
            </div>
          </dl>
        </details>
      </CardBody>

      <CardFooter className="module-management-card__footer">
        <span>{module.removable ? "可卸载模块" : "核心模块不可卸载"}</span>
        <div className="inline-actions">
          {module.configurable && module.settingsRoute ? (
            <Link className="module-management-card__settings-link" href={module.settingsRoute}>
              <Icon name="sliders-horizontal" size="sm" />
              训练设置
            </Link>
          ) : null}
          <Button
            disabled={busy || !module.removable || isUninstalled}
            size="sm"
            variant="danger"
            onClick={() => onRequestUninstall(module)}
          >
            <Icon name="trash" size="sm" />
            {isUninstalled ? "已卸载" : "卸载模块"}
          </Button>
        </div>
      </CardFooter>
    </Card>
  );
}
