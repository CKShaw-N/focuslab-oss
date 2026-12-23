// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z, ZodError } from "zod";

import { TaskFrequency, type Prisma, type PrismaClient } from "@/generated/prisma/client";
import {
  moduleAccessPolicySchema,
  parentControlSnapshotSchema,
  type ModuleAccessPolicy,
  type ParentControlSnapshot,
  type ParentTask,
} from "@/permissions";

import { DatabaseRepositoryError } from "../../database/errors";
import type { ParentControlStore } from "./parent-control-store";

const repositoryIdentitySchema = z
  .object({
    childProfileId: z.uuid(),
    ownerUserId: z.uuid(),
  })
  .strict();

const taskSourcePrefix = "focuslab.parent-task.v1:";

const frequencyByDomain = {
  daily: TaskFrequency.DAILY,
  weekly: TaskFrequency.WEEKLY,
} as const;

const frequencyByDatabase = {
  DAILY: "daily",
  WEEKLY: "weekly",
} as const;

export interface PostgresqlParentControlRepositoryOptions {
  readonly childProfileId: unknown;
  readonly client: PrismaClient;
  readonly now?: () => Date;
  readonly ownerUserId: unknown;
}

export class PostgresqlParentControlRepository implements ParentControlStore {
  readonly #childProfileId: string;
  readonly #client: PrismaClient;
  readonly #now: () => Date;
  readonly #ownerUserId: string;

  constructor({
    childProfileId,
    client,
    now = () => new Date(),
    ownerUserId,
  }: PostgresqlParentControlRepositoryOptions) {
    const identity = repositoryIdentitySchema.parse({ childProfileId, ownerUserId });
    this.#childProfileId = identity.childProfileId;
    this.#client = client;
    this.#now = now;
    this.#ownerUserId = identity.ownerUserId;
  }

  async load(): Promise<ParentControlSnapshot> {
    return this.runOperation(async () => {
      const child = await this.#client.childProfile.findFirst({
        where: {
          id: this.#childProfileId,
          ownerUserId: this.#ownerUserId,
          deletedAt: null,
        },
        include: {
          modulePermissions: {
            where: { deletedAt: null },
            include: { installation: { include: { definition: true } } },
          },
          dailyTasks: {
            where: { deletedAt: null },
            include: { installation: { include: { definition: true } } },
            orderBy: { createdAt: "asc" },
          },
        },
      });

      if (child === null) this.throwOwnershipDenied();

      const modulePolicies = child.modulePermissions.map((permission) =>
        moduleAccessPolicySchema.parse({
          moduleId: permission.installation.definition.moduleKey,
          authorized: permission.authorized,
          allowedSizes: permission.allowedSizes,
          allowedModes: permission.allowedModes,
          sessionMinutes: permission.sessionMinutes,
          dailyMinutes: permission.dailyMinutes,
          availabilityWindows: permission.availabilityWindows,
        }),
      );
      const tasks = child.dailyTasks.map((task): ParentTask => ({
        id: this.removeTaskSourcePrefix(task.sourceKey),
        title: task.title,
        frequency: frequencyByDatabase[task.frequency],
        moduleId: task.installation.definition.moduleKey,
        targetMinutes: task.targetMinutes,
        completed: task.completedAt !== null,
        createdAt: task.createdAt.toISOString(),
      }));

      return parentControlSnapshotSchema.parse({
        schemaVersion: 1,
        child: { id: child.id, name: child.name, age: child.age },
        modulePolicies,
        tasks,
        updatedAt: child.updatedAt.toISOString(),
      });
    });
  }

  async save(input: unknown): Promise<ParentControlSnapshot> {
    const snapshot = parentControlSnapshotSchema.parse(input);

    if (snapshot.child.id !== this.#childProfileId) this.throwOwnershipDenied();

    await this.runOperation(() =>
      this.#client.$transaction(async (transaction) => {
        const child = await transaction.childProfile.findFirst({
          where: {
            id: this.#childProfileId,
            ownerUserId: this.#ownerUserId,
            deletedAt: null,
          },
          select: { id: true },
        });

        if (child === null) this.throwOwnershipDenied();

        const installations = await transaction.moduleInstallation.findMany({
          include: { definition: true },
        });
        const installationByModuleId = new Map(
          installations.map((installation) => [installation.definition.moduleKey, installation]),
        );

        await transaction.childProfile.update({
          where: { id: this.#childProfileId },
          data: { name: snapshot.child.name, age: snapshot.child.age },
        });

        const activePermissionInstallationIds: string[] = [];
        for (const policy of snapshot.modulePolicies) {
          const installation = installationByModuleId.get(policy.moduleId);
          if (installation === undefined) {
            throw new DatabaseRepositoryError(
              "database-operation-failed",
              `The module is not installed: ${policy.moduleId}`,
            );
          }

          activePermissionInstallationIds.push(installation.id);
          await transaction.parentModulePermission.upsert({
            where: {
              childProfileId_moduleInstallationId: {
                childProfileId: this.#childProfileId,
                moduleInstallationId: installation.id,
              },
            },
            create: this.createPermissionData(policy, installation.id),
            update: {
              authorized: policy.authorized,
              allowedSizes: [...policy.allowedSizes],
              allowedModes: [...policy.allowedModes],
              sessionMinutes: policy.sessionMinutes,
              dailyMinutes: policy.dailyMinutes,
              availabilityWindows: policy.availabilityWindows.map((window) => ({ ...window })),
              deletedAt: null,
            },
          });
        }

        await transaction.parentModulePermission.updateMany({
          where: {
            childProfileId: this.#childProfileId,
            moduleInstallationId: { notIn: activePermissionInstallationIds },
            deletedAt: null,
          },
          data: { authorized: false, deletedAt: this.#now() },
        });

        const activeTaskSourceKeys: string[] = [];
        for (const task of snapshot.tasks) {
          const installation = installationByModuleId.get(task.moduleId);
          if (installation === undefined) {
            throw new DatabaseRepositoryError(
              "database-operation-failed",
              `The module is not installed: ${task.moduleId}`,
            );
          }

          const sourceKey = this.createTaskSourceKey(task.id);
          activeTaskSourceKeys.push(sourceKey);
          await transaction.dailyTask.upsert({
            where: {
              childProfileId_sourceKey: {
                childProfileId: this.#childProfileId,
                sourceKey,
              },
            },
            create: {
              childProfileId: this.#childProfileId,
              createdByUserId: this.#ownerUserId,
              moduleInstallationId: installation.id,
              sourceKey,
              title: task.title,
              frequency: frequencyByDomain[task.frequency],
              targetMinutes: task.targetMinutes,
              scheduledFor: this.startOfUtcDay(this.#now()),
              completedAt: task.completed ? this.#now() : null,
            },
            update: {
              moduleInstallationId: installation.id,
              title: task.title,
              frequency: frequencyByDomain[task.frequency],
              targetMinutes: task.targetMinutes,
              completedAt: task.completed ? this.#now() : null,
              deletedAt: null,
            },
          });
        }

        await transaction.dailyTask.updateMany({
          where: {
            childProfileId: this.#childProfileId,
            sourceKey: { notIn: activeTaskSourceKeys },
            deletedAt: null,
          },
          data: { deletedAt: this.#now() },
        });
      }),
    );

    return this.load();
  }

  private createPermissionData(
    policy: ModuleAccessPolicy,
    moduleInstallationId: string,
  ): Prisma.ParentModulePermissionUncheckedCreateInput {
    return {
      childProfileId: this.#childProfileId,
      moduleInstallationId,
      authorized: policy.authorized,
      allowedSizes: [...policy.allowedSizes],
      allowedModes: [...policy.allowedModes],
      sessionMinutes: policy.sessionMinutes,
      dailyMinutes: policy.dailyMinutes,
      availabilityWindows: policy.availabilityWindows.map((window) => ({ ...window })),
    };
  }

  private createTaskSourceKey(taskId: string): string {
    return taskId.startsWith(taskSourcePrefix) ? taskId : `${taskSourcePrefix}${taskId}`;
  }

  private removeTaskSourcePrefix(sourceKey: string): string {
    return sourceKey.startsWith(taskSourcePrefix)
      ? sourceKey.slice(taskSourcePrefix.length)
      : sourceKey;
  }

  private startOfUtcDay(date: Date): Date {
    return new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  }

  private throwOwnershipDenied(): never {
    throw new DatabaseRepositoryError(
      "ownership-denied",
      "The child profile does not belong to the current parent",
    );
  }

  private async runOperation<Result>(operation: () => Promise<Result>): Promise<Result> {
    try {
      return await operation();
    } catch (error: unknown) {
      if (error instanceof ZodError || error instanceof DatabaseRepositoryError) throw error;

      throw new DatabaseRepositoryError(
        "database-operation-failed",
        "The parent-control database operation could not be completed",
      );
    }
  }
}
