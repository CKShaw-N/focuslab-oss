// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z, ZodError } from "zod";

import {
  ModuleCategory as DatabaseModuleCategory,
  ModuleStatus as DatabaseModuleStatus,
  type Prisma,
  type PrismaClient,
} from "@/generated/prisma/client";
import {
  MODULE_OPERATION_ACTIONS,
  ModuleRegistry,
  ModuleRegistryError,
  moduleEnablementSchema,
  moduleIdSchema,
  moduleManifestSchema,
  moduleMoveSchema,
  moduleVisibilitySchema,
  type ModuleDefinition,
  type ModuleOperationAction,
  type ModuleOperationLog,
  type ModuleRepository,
  type ModuleRepositorySnapshot,
  type ModuleStatus,
} from "@/module-system";
import { initialModuleManifests } from "@/modules";

import { DatabaseRepositoryError } from "../../database/errors";

const actorUserIdSchema = z.uuid().optional();
const moduleOperationActionSchema = z.enum(MODULE_OPERATION_ACTIONS);
const maxOperationLogs = 200;

type ModuleInstallationRecord = Prisma.ModuleInstallationGetPayload<{
  include: { definition: true };
}>;

type ModuleOperationLogRecord = Prisma.OperationLogGetPayload<{
  include: { installation: { include: { definition: true } } };
}>;

const databaseCategoryByDomain = {
  attention: DatabaseModuleCategory.ATTENTION,
  memory: DatabaseModuleCategory.MEMORY,
  language: DatabaseModuleCategory.LANGUAGE,
  math: DatabaseModuleCategory.MATH,
} as const;

const domainCategoryByDatabase = {
  ATTENTION: "attention",
  MEMORY: "memory",
  LANGUAGE: "language",
  MATH: "math",
} as const;

const databaseStatusByDomain = {
  "installed-active": DatabaseModuleStatus.INSTALLED_ACTIVE,
  "installed-disabled": DatabaseModuleStatus.INSTALLED_DISABLED,
  uninstalled: DatabaseModuleStatus.UNINSTALLED,
  deprecated: DatabaseModuleStatus.DEPRECATED,
} as const satisfies Record<ModuleStatus, DatabaseModuleStatus>;

const domainStatusByDatabase = {
  INSTALLED_ACTIVE: "installed-active",
  INSTALLED_DISABLED: "installed-disabled",
  UNINSTALLED: "uninstalled",
  DEPRECATED: "deprecated",
} as const satisfies Record<DatabaseModuleStatus, ModuleStatus>;

export interface PostgresqlModuleRepositoryOptions {
  readonly client: PrismaClient;
  readonly actorUserId?: unknown;
  readonly now?: () => Date;
  readonly seedManifests?: unknown;
}

export class PostgresqlModuleRepository implements ModuleRepository {
  readonly #client: PrismaClient;
  readonly #actorUserId: string | undefined;
  readonly #now: () => Date;
  readonly #seedModules: readonly ModuleDefinition[];

  constructor({
    actorUserId,
    client,
    now = () => new Date(),
    seedManifests = initialModuleManifests,
  }: PostgresqlModuleRepositoryOptions) {
    this.#client = client;
    this.#actorUserId = actorUserIdSchema.parse(actorUserId);
    this.#now = now;
    this.#seedModules = new ModuleRegistry(seedManifests).list();
  }

  async load(): Promise<ModuleRepositorySnapshot> {
    return this.runOperation(async () => {
      await this.ensureCatalog();
      const [installations, operationLogs] = await this.#client.$transaction([
        this.#client.moduleInstallation.findMany({
          include: { definition: true },
          orderBy: [{ sortOrder: "asc" }, { definition: { moduleKey: "asc" } }],
        }),
        this.#client.operationLog.findMany({
          where: {
            action: { in: [...MODULE_OPERATION_ACTIONS] },
            moduleInstallationId: { not: null },
          },
          include: { installation: { include: { definition: true } } },
          orderBy: { occurredAt: "desc" },
          take: maxOperationLogs,
        }),
      ]);

      return this.createSnapshot(installations, operationLogs);
    });
  }

  async setEnabled(
    moduleIdInput: unknown,
    enabledInput: unknown,
  ): Promise<ModuleRepositorySnapshot> {
    const { enabled, moduleId } = moduleEnablementSchema.parse({
      enabled: enabledInput,
      moduleId: moduleIdInput,
    });

    await this.runOperation(() =>
      this.#client.$transaction(async (transaction) => {
        const installation = await this.getRequiredInstallation(transaction, moduleId);
        const registry = new ModuleRegistry([this.toDomainModule(installation)]);
        const updated = registry.setEnabled(moduleId, enabled);

        await transaction.moduleInstallation.update({
          where: { id: installation.id },
          data: {
            enabled: updated.enabled,
            status: databaseStatusByDomain[updated.status],
          },
        });
        await this.createOperationLog(transaction, installation, {
          action: updated.enabled ? "enabled" : "disabled",
          summary: updated.enabled ? "启用模块" : "停用模块",
          metadata: { enabled: updated.enabled },
        });
      }),
    );

    return this.load();
  }

  async setHomeVisible(
    moduleIdInput: unknown,
    homeVisibleInput: unknown,
  ): Promise<ModuleRepositorySnapshot> {
    const { homeVisible, moduleId } = moduleVisibilitySchema.parse({
      homeVisible: homeVisibleInput,
      moduleId: moduleIdInput,
    });

    await this.runOperation(() =>
      this.#client.$transaction(async (transaction) => {
        const installation = await this.getRequiredInstallation(transaction, moduleId);
        const registry = new ModuleRegistry([this.toDomainModule(installation)]);
        const updated = registry.setHomeVisible(moduleId, homeVisible);

        await transaction.moduleInstallation.update({
          where: { id: installation.id },
          data: { homeVisible: updated.homeVisible },
        });
        await this.createOperationLog(transaction, installation, {
          action: updated.homeVisible ? "home-shown" : "home-hidden",
          summary: updated.homeVisible ? "显示儿童首页入口" : "隐藏儿童首页入口",
          metadata: { homeVisible: updated.homeVisible },
        });
      }),
    );

    return this.load();
  }

  async moveModule(
    moduleIdInput: unknown,
    directionInput: unknown,
  ): Promise<ModuleRepositorySnapshot> {
    const { direction, moduleId } = moduleMoveSchema.parse({
      direction: directionInput,
      moduleId: moduleIdInput,
    });

    await this.runOperation(() =>
      this.#client.$transaction(async (transaction) => {
        const installations = await transaction.moduleInstallation.findMany({
          include: { definition: true },
          orderBy: [{ sortOrder: "asc" }, { definition: { moduleKey: "asc" } }],
        });
        const currentIndex = installations.findIndex(
          (installation) => installation.definition.moduleKey === moduleId,
        );

        if (currentIndex < 0) {
          throw new ModuleRegistryError(
            "module-not-found",
            moduleId,
            `Module not found: ${moduleId}`,
          );
        }

        const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
        const current = installations.at(currentIndex);
        const target = installations.at(targetIndex);
        if (current === undefined || target === undefined) return;

        await Promise.all([
          transaction.moduleInstallation.update({
            where: { id: current.id },
            data: { sortOrder: target.sortOrder },
          }),
          transaction.moduleInstallation.update({
            where: { id: target.id },
            data: { sortOrder: current.sortOrder },
          }),
        ]);
        await this.createOperationLog(transaction, current, {
          action: "order-changed",
          summary: direction === "up" ? "上移模块排序" : "下移模块排序",
          metadata: { direction },
        });
      }),
    );

    return this.load();
  }

  async uninstall(moduleIdInput: unknown): Promise<ModuleRepositorySnapshot> {
    const moduleId = moduleIdSchema.parse(moduleIdInput);

    await this.runOperation(() =>
      this.#client.$transaction(async (transaction) => {
        const installation = await this.getRequiredInstallation(transaction, moduleId);
        const registry = new ModuleRegistry([this.toDomainModule(installation)]);
        const updated = registry.uninstall(moduleId);

        await transaction.moduleInstallation.update({
          where: { id: installation.id },
          data: {
            enabled: false,
            homeVisible: false,
            status: databaseStatusByDomain[updated.status],
            uninstalledAt: installation.uninstalledAt ?? this.#now(),
          },
        });
        await this.createOperationLog(transaction, installation, {
          action: "uninstalled",
          summary: "卸载模块并保留设置、权限与训练历史",
          metadata: { historyRetained: true },
        });
      }),
    );

    return this.load();
  }

  private async ensureCatalog(): Promise<void> {
    await this.#client.$transaction(async (transaction) => {
      for (const domainModule of this.#seedModules) {
        const definition = await transaction.moduleDefinition.upsert({
          where: { moduleKey: domainModule.id },
          create: {
            moduleKey: domainModule.id,
            name: domainModule.name,
            description: domainModule.description ?? "",
            currentVersion: domainModule.version,
            route: domainModule.route,
            settingsRoute: domainModule.settingsRoute ?? null,
            iconAsset: domainModule.iconAsset,
            category: databaseCategoryByDomain[domainModule.category],
            minAge: domainModule.minAge,
            maxAge: domainModule.maxAge,
            supportedDevices: [...domainModule.supportedDevices],
            permissions: [...domainModule.permissions],
            configurable: domainModule.configurable,
            removable: domainModule.removable,
          },
          update: {
            name: domainModule.name,
            description: domainModule.description ?? "",
            currentVersion: domainModule.version,
            route: domainModule.route,
            settingsRoute: domainModule.settingsRoute ?? null,
            iconAsset: domainModule.iconAsset,
            category: databaseCategoryByDomain[domainModule.category],
            minAge: domainModule.minAge,
            maxAge: domainModule.maxAge,
            supportedDevices: [...domainModule.supportedDevices],
            permissions: [...domainModule.permissions],
            configurable: domainModule.configurable,
            removable: domainModule.removable,
          },
        });

        await transaction.moduleInstallation.upsert({
          where: { moduleDefinitionId: definition.id },
          create: {
            moduleDefinitionId: definition.id,
            installedVersion: domainModule.version,
            status: databaseStatusByDomain[domainModule.status],
            enabled: domainModule.enabled,
            homeVisible: domainModule.homeVisible,
            sortOrder: domainModule.order,
            uninstalledAt: domainModule.status === "uninstalled" ? this.#now() : null,
          },
          update: { installedVersion: domainModule.version },
        });
      }
    });
  }

  private async getRequiredInstallation(
    transaction: Prisma.TransactionClient,
    moduleId: string,
  ): Promise<ModuleInstallationRecord> {
    const installation = await transaction.moduleInstallation.findFirst({
      where: { definition: { moduleKey: moduleId } },
      include: { definition: true },
    });

    if (installation === null) {
      throw new ModuleRegistryError("module-not-found", moduleId, `Module not found: ${moduleId}`);
    }

    return installation;
  }

  private async createOperationLog(
    transaction: Prisma.TransactionClient,
    installation: ModuleInstallationRecord,
    details: {
      readonly action: ModuleOperationAction;
      readonly summary: string;
      readonly metadata: Prisma.InputJsonValue;
    },
  ): Promise<void> {
    await transaction.operationLog.create({
      data: {
        actorUserId: this.#actorUserId ?? null,
        moduleInstallationId: installation.id,
        action: details.action,
        entityType: "module-installation",
        entityId: installation.id,
        summary: details.summary,
        metadata: details.metadata,
        occurredAt: this.#now(),
      },
    });
  }

  private createSnapshot(
    installations: readonly ModuleInstallationRecord[],
    operationLogs: readonly ModuleOperationLogRecord[],
  ): ModuleRepositorySnapshot {
    return Object.freeze({
      modules: Object.freeze(
        installations.map((installation) => this.toDomainModule(installation)),
      ),
      operationLogs: Object.freeze(
        operationLogs.flatMap((operationLog) => {
          if (operationLog.installation === null) return [];

          return [
            Object.freeze({
              id: operationLog.id,
              moduleId: operationLog.installation.definition.moduleKey,
              moduleName: operationLog.installation.definition.name,
              action: moduleOperationActionSchema.parse(operationLog.action),
              summary: operationLog.summary,
              occurredAt: operationLog.occurredAt.toISOString(),
            } satisfies ModuleOperationLog),
          ];
        }),
      ),
      recoveredFromInvalidStorage: false,
    });
  }

  private toDomainModule(installation: ModuleInstallationRecord): ModuleDefinition {
    return moduleManifestSchema.parse({
      id: installation.definition.moduleKey,
      name: installation.definition.name,
      description: installation.definition.description || undefined,
      version: installation.installedVersion,
      route: installation.definition.route,
      settingsRoute: installation.definition.settingsRoute ?? undefined,
      iconAsset: installation.definition.iconAsset,
      status: domainStatusByDatabase[installation.status],
      enabled: installation.enabled,
      homeVisible: installation.homeVisible,
      order: installation.sortOrder,
      category: domainCategoryByDatabase[installation.definition.category],
      minAge: installation.definition.minAge,
      maxAge: installation.definition.maxAge,
      supportedDevices: installation.definition.supportedDevices,
      permissions: installation.definition.permissions,
      configurable: installation.definition.configurable,
      removable: installation.definition.removable,
    }) as ModuleDefinition;
  }

  private async runOperation<Result>(operation: () => Promise<Result>): Promise<Result> {
    try {
      return await operation();
    } catch (error: unknown) {
      if (error instanceof ZodError || error instanceof ModuleRegistryError) throw error;

      throw new DatabaseRepositoryError(
        "database-operation-failed",
        "The module database operation could not be completed",
      );
    }
  }
}
