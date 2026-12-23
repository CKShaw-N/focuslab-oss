// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { randomUUID } from "node:crypto";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import {
  GuardianSecurityEventSeverity,
  ModuleCategory,
  ModuleStatus,
  TrainingSessionStatus,
  UserRole,
  type PrismaClient,
} from "@/generated/prisma/client";
import type { ModuleDefinition } from "@/module-system";
import { PostgresqlModuleRepository } from "@/services/modules/postgresql-module-repository";
import { PostgresqlParentControlRepository } from "@/services/parent-controls/postgresql-parent-control-repository";
import {
  hashGuardianDeviceSessionCredential,
  PostgresqlGuardianDeviceSessionRepository,
} from "@/services/identity/guardian-device-session";
import {
  PostgresqlGuardianSecurityEventRepository,
  acknowledgeGuardianSecurityEvents,
  archiveGuardianSecurityEvent,
  listGuardianSecurityEvents,
  restoreGuardianSecurityEvent,
  updateGuardianSecurityNotificationPreference,
} from "@/services/identity/guardian-security-event";
import { NUMBER_CODE_REPOSITORY_STORAGE_KEY } from "@/services/number-memory/local-storage-number-code-repository";
import {
  createModulePolicyFixture,
  createParentControlSnapshotFixture,
} from "@/tests/factories/parent-control-factory";

import { disconnectPrismaClient, getPrismaClient } from "./prisma-client";
import { LocalDataMigrationService } from "./local-data-migration-service";

describe("PostgreSQL repositories", () => {
  const testRunId = randomUUID();
  const legacyProfileId = `integration-${testRunId}`;
  const testModuleKey = `integration-${testRunId}`;
  const testModuleManifest = {
    id: testModuleKey,
    name: "Integration test module",
    description: "Isolated module used only by the PostgreSQL integration suite.",
    version: "1.0.0",
    route: `/child/modules/${testModuleKey}`,
    iconAsset: "/assets/modules/arithmetic.png",
    status: "installed-active",
    enabled: true,
    homeVisible: false,
    order: 9_000,
    category: "math",
    minAge: 6,
    maxAge: 16,
    supportedDevices: ["desktop"],
    permissions: ["write_training_record"],
    configurable: false,
    removable: true,
  } as const satisfies ModuleDefinition;
  let client: PrismaClient;
  let ownerUserId: string;
  let otherParentUserId: string;
  let childProfileId: string;
  let testModuleDefinitionId: string;
  let testModuleInstallationId: string;

  beforeAll(async () => {
    client = getPrismaClient();

    const owner = await client.user.create({
      data: {
        role: UserRole.PARENT,
        displayName: `Integration owner ${testRunId}`,
      },
    });
    const otherParent = await client.user.create({
      data: {
        role: UserRole.PARENT,
        displayName: `Integration other parent ${testRunId}`,
      },
    });
    ownerUserId = owner.id;
    otherParentUserId = otherParent.id;

    const child = await client.childProfile.create({
      data: {
        ownerUserId,
        legacyProfileId,
        name: "Integration child",
        age: 8,
        timezone: "Pacific/Auckland",
      },
    });
    childProfileId = child.id;

    const definition = await client.moduleDefinition.create({
      data: {
        moduleKey: testModuleKey,
        name: testModuleManifest.name,
        description: testModuleManifest.description,
        currentVersion: testModuleManifest.version,
        route: testModuleManifest.route,
        iconAsset: testModuleManifest.iconAsset,
        category: ModuleCategory.MATH,
        minAge: testModuleManifest.minAge,
        maxAge: testModuleManifest.maxAge,
        supportedDevices: [...testModuleManifest.supportedDevices],
        permissions: [...testModuleManifest.permissions],
        configurable: testModuleManifest.configurable,
        removable: testModuleManifest.removable,
        installation: {
          create: {
            installedVersion: testModuleManifest.version,
            status: ModuleStatus.INSTALLED_ACTIVE,
            enabled: true,
            homeVisible: false,
            sortOrder: testModuleManifest.order,
          },
        },
      },
      include: { installation: true },
    });
    if (definition.installation === null) {
      throw new Error("Failed to create isolated integration module installation");
    }
    testModuleDefinitionId = definition.id;
    testModuleInstallationId = definition.installation.id;
  });

  afterAll(async () => {
    if (client === undefined) return;

    if (childProfileId !== undefined) {
      await client.trainingEvent.deleteMany({
        where: { trainingSession: { childProfileId } },
      });
      await client.arithmeticSession.deleteMany({
        where: { trainingSession: { childProfileId } },
      });
      await client.trainingSession.deleteMany({ where: { childProfileId } });
      await client.dataMigrationReceipt.deleteMany({ where: { childProfileId } });
      await client.numberCode.deleteMany({ where: { childProfileId } });
      await client.moduleSetting.deleteMany({ where: { childProfileId } });
      await client.parentModulePermission.deleteMany({ where: { childProfileId } });
      await client.dailyTask.deleteMany({ where: { childProfileId } });
      await client.childProfile.deleteMany({ where: { id: childProfileId } });
    }

    const actorIds = [ownerUserId, otherParentUserId].filter(
      (value): value is string => value !== undefined,
    );
    await client.guardianDeviceSession.deleteMany({ where: { userId: { in: actorIds } } });
    await client.guardianSecurityNotificationPreference.deleteMany({
      where: { userId: { in: actorIds } },
    });
    await client.operationLog.deleteMany({ where: { actorUserId: { in: actorIds } } });
    if (testModuleInstallationId !== undefined) {
      await client.moduleInstallation.deleteMany({
        where: { id: testModuleInstallationId },
      });
    }
    if (testModuleDefinitionId !== undefined) {
      await client.moduleDefinition.deleteMany({
        where: { id: testModuleDefinitionId },
      });
    }
    await client.user.deleteMany({ where: { id: { in: actorIds } } });
    await disconnectPrismaClient();
  });

  it("denies a parent access to another parent's child profile", async () => {
    const repository = new PostgresqlParentControlRepository({
      childProfileId,
      client,
      ownerUserId: otherParentUserId,
    });

    await expect(repository.load()).rejects.toMatchObject({ code: "ownership-denied" });
  });

  it("registers and owner-scopes revocable guardian device sessions", async () => {
    const repository = new PostgresqlGuardianDeviceSessionRepository(client);
    const credential = "d".repeat(43);
    const tokenHash = hashGuardianDeviceSessionCredential(credential);
    if (!tokenHash) throw new Error("Expected a valid integration device credential");
    const created = await repository.create({
      clientFingerprint: "f".repeat(64),
      deviceLabel: "Integration · Device",
      expiresAt: new Date("2026-08-17T00:00:00.000Z"),
      tokenHash,
      userId: ownerUserId,
    });

    expect(
      await repository.findActive({
        now: new Date("2026-07-17T00:00:00.000Z"),
        tokenHash,
        userId: ownerUserId,
      }),
    ).toMatchObject({ id: created.id, userId: ownerUserId });
    expect(
      await repository.revokeOwned({
        now: new Date("2026-07-17T01:00:00.000Z"),
        reason: "REMOTE",
        sessionId: created.id,
        userId: otherParentUserId,
      }),
    ).toBe(false);
    expect(
      await repository.revokeOwned({
        now: new Date("2026-07-17T01:00:00.000Z"),
        reason: "REMOTE",
        sessionId: created.id,
        userId: ownerUserId,
      }),
    ).toBe(true);
    expect(await repository.listForUser(ownerUserId)).toEqual([
      expect.objectContaining({ id: created.id, revocationReason: "REMOTE" }),
    ]);
  });

  it("renames an owned device and atomically revokes every other active device", async () => {
    const repository = new PostgresqlGuardianDeviceSessionRepository(client);
    const expiresAt = new Date("2026-08-17T00:00:00.000Z");
    const credentials = ["e", "f", "g", "h"].map((character) => character.repeat(43));
    const tokenHashes = credentials.map((credential) =>
      hashGuardianDeviceSessionCredential(credential),
    );
    if (tokenHashes.some((tokenHash) => tokenHash === null)) {
      throw new Error("Expected valid integration device credentials");
    }
    const [currentHash, otherHash, tabletHash, foreignHash] = tokenHashes;
    if (!currentHash || !otherHash || !tabletHash || !foreignHash) {
      throw new Error("Expected four integration device credential hashes");
    }

    const current = await repository.create({
      clientFingerprint: "1".repeat(64),
      deviceLabel: "Integration · Current",
      expiresAt,
      tokenHash: currentHash,
      userId: ownerUserId,
    });
    const other = await repository.create({
      clientFingerprint: "2".repeat(64),
      deviceLabel: "Integration · Other",
      expiresAt,
      tokenHash: otherHash,
      userId: ownerUserId,
    });
    const tablet = await repository.create({
      clientFingerprint: "3".repeat(64),
      deviceLabel: "Integration · Tablet",
      expiresAt,
      tokenHash: tabletHash,
      userId: ownerUserId,
    });
    const foreign = await repository.create({
      clientFingerprint: "4".repeat(64),
      deviceLabel: "Integration · Foreign",
      expiresAt,
      tokenHash: foreignHash,
      userId: otherParentUserId,
    });
    const now = new Date("2026-07-17T02:00:00.000Z");

    expect(
      await repository.renameOwned({
        deviceLabel: "家庭主机",
        now,
        sessionId: current.id,
        userId: ownerUserId,
      }),
    ).toBe(true);
    expect(
      await repository.renameOwned({
        deviceLabel: "不允许修改",
        now,
        sessionId: foreign.id,
        userId: ownerUserId,
      }),
    ).toBe(false);
    expect(
      await repository.revokeAllOwnedExcept({
        currentSessionId: current.id,
        now,
        reason: "REMOTE",
        userId: ownerUserId,
      }),
    ).toBe(2);

    expect(
      await client.guardianDeviceSession.findUnique({ where: { id: current.id } }),
    ).toMatchObject({ deviceLabel: "家庭主机", revokedAt: null });
    expect(
      await client.guardianDeviceSession.findUnique({ where: { id: other.id } }),
    ).toMatchObject({ revocationReason: "REMOTE", revokedAt: now });
    expect(
      await client.guardianDeviceSession.findUnique({ where: { id: tablet.id } }),
    ).toMatchObject({ revocationReason: "REMOTE", revokedAt: now });
    expect(
      await client.guardianDeviceSession.findUnique({ where: { id: foreign.id } }),
    ).toMatchObject({ deviceLabel: "Integration · Foreign", revokedAt: null });

    const auditLogs = await client.operationLog.findMany({
      orderBy: { occurredAt: "asc" },
      where: {
        actorUserId: ownerUserId,
        entityId: { in: [current.id, other.id, tablet.id] },
        entityType: "guardian-device-session",
      },
    });
    expect(auditLogs).toHaveLength(6);
    expect(auditLogs.map((log) => log.action)).toEqual(
      expect.arrayContaining([
        "guardian-device-session-created",
        "guardian-device-session-created",
        "guardian-device-session-created",
        "guardian-device-renamed",
        "guardian-device-session-revoked",
        "guardian-device-session-revoked",
      ]),
    );
    expect(
      auditLogs
        .filter((log) => log.action !== "guardian-device-session-created")
        .every((log) => log.occurredAt.getTime() === now.getTime()),
    ).toBe(true);
  });

  it("lists and acknowledges only the owner's guardian security events", async () => {
    const repository = new PostgresqlGuardianSecurityEventRepository(client);
    const now = new Date("2026-07-17T03:00:00.000Z");
    const ownerEvent = await client.operationLog.create({
      data: {
        action: "guardian-device-session-created",
        actorUserId: ownerUserId,
        entityId: randomUUID(),
        entityType: "guardian-device-session",
        metadata: { deviceLabel: "Integration · Security Event" },
        occurredAt: now,
        securitySeverity: GuardianSecurityEventSeverity.WARNING,
        summary: "Integration security event",
      },
    });
    const foreignEvent = await client.operationLog.create({
      data: {
        action: "guardian-device-session-created",
        actorUserId: otherParentUserId,
        entityId: randomUUID(),
        entityType: "guardian-device-session",
        metadata: { deviceLabel: "Foreign · Security Event" },
        occurredAt: now,
        securitySeverity: GuardianSecurityEventSeverity.WARNING,
        summary: "Foreign security event",
      },
    });

    const before = await listGuardianSecurityEvents(ownerUserId, repository);
    expect(before.events).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: ownerEvent.id, acknowledgedAt: null }),
      ]),
    );
    expect(before.events.some((event) => event.id === foreignEvent.id)).toBe(false);
    await expect(
      acknowledgeGuardianSecurityEvents(ownerUserId, { eventId: foreignEvent.id }, repository, now),
    ).resolves.toBe(0);
    await expect(
      acknowledgeGuardianSecurityEvents(ownerUserId, { eventId: ownerEvent.id }, repository, now),
    ).resolves.toBe(1);

    expect(
      await client.operationLog.findUniqueOrThrow({ where: { id: ownerEvent.id } }),
    ).toMatchObject({ acknowledgedAt: now });
    expect(
      await client.operationLog.findUniqueOrThrow({ where: { id: foreignEvent.id } }),
    ).toMatchObject({ acknowledgedAt: null });

    await expect(
      updateGuardianSecurityNotificationPreference(
        ownerUserId,
        { minimumSeverity: "warning" },
        repository,
      ),
    ).resolves.toEqual({ minimumSeverity: "warning" });
    await expect(
      archiveGuardianSecurityEvent(ownerUserId, foreignEvent.id, repository, now),
    ).resolves.toBe(false);
    await expect(
      archiveGuardianSecurityEvent(ownerUserId, ownerEvent.id, repository, now),
    ).resolves.toBe(true);

    const archived = await listGuardianSecurityEvents(ownerUserId, repository, {
      page: 1,
      pageSize: 5,
      view: "archived",
    });
    expect(archived.events).toEqual([
      expect.objectContaining({ archivedAt: now.toISOString(), id: ownerEvent.id }),
    ]);
    await expect(
      restoreGuardianSecurityEvent(ownerUserId, ownerEvent.id, repository),
    ).resolves.toBe(true);
    expect(
      await listGuardianSecurityEvents(ownerUserId, repository, {
        page: 1,
        pageSize: 5,
        view: "active",
      }),
    ).toMatchObject({
      preference: { minimumSeverity: "warning" },
      totalCount: expect.any(Number),
    });
  });

  it("rolls back all parent-control writes when one module is invalid", async () => {
    const repository = new PostgresqlParentControlRepository({
      childProfileId,
      client,
      ownerUserId,
    });
    const snapshot = createParentControlSnapshotFixture({
      child: {
        id: childProfileId,
        name: "This update must roll back",
      },
      modulePolicies: [
        createModulePolicyFixture(),
        createModulePolicyFixture({ moduleId: "unknown-module" }),
      ],
    });

    await expect(repository.save(snapshot)).rejects.toMatchObject({
      code: "database-operation-failed",
    });

    const [child, permissionCount] = await Promise.all([
      client.childProfile.findUniqueOrThrow({ where: { id: childProfileId } }),
      client.parentModulePermission.count({ where: { childProfileId } }),
    ]);
    expect(child.name).toBe("Integration child");
    expect(permissionCount).toBe(0);
  });

  it("enforces the child legacy-profile uniqueness constraint", async () => {
    await expect(
      client.childProfile.create({
        data: {
          ownerUserId,
          legacyProfileId,
          name: "Duplicate child",
          age: 9,
        },
      }),
    ).rejects.toBeDefined();

    expect(await client.childProfile.count({ where: { ownerUserId, legacyProfileId } })).toBe(1);
  });

  it("retains training history when a module is uninstalled", async () => {
    const sourceKey = `integration-session-${testRunId}`;
    const session = await client.trainingSession.create({
      data: {
        childProfileId,
        moduleInstallationId: testModuleInstallationId,
        sourceKey,
        sessionKind: "integration-test",
        status: TrainingSessionStatus.COMPLETED,
        startedAt: new Date("2026-07-16T00:00:00.000Z"),
        completedAt: new Date("2026-07-16T00:01:00.000Z"),
        durationMs: 60_000,
        accuracy: 100,
        settingsSnapshot: { testRunId },
        summary: { correct: 1 },
        events: {
          create: {
            sequence: 1,
            eventType: "answer",
            occurredAt: new Date("2026-07-16T00:00:30.000Z"),
            correct: true,
            payload: { answer: 2 },
          },
        },
      },
    });
    const repository = new PostgresqlModuleRepository({
      actorUserId: ownerUserId,
      client,
      seedManifests: [testModuleManifest],
    });

    await repository.uninstall(testModuleKey);

    const [installation, retainedSession, retainedEventCount] = await Promise.all([
      client.moduleInstallation.findUniqueOrThrow({
        where: { id: testModuleInstallationId },
      }),
      client.trainingSession.findUnique({ where: { id: session.id } }),
      client.trainingEvent.count({ where: { trainingSessionId: session.id } }),
    ]);
    expect(installation.status).toBe(ModuleStatus.UNINSTALLED);
    expect(installation.enabled).toBe(false);
    expect(installation.homeVisible).toBe(false);
    expect(retainedSession).not.toBeNull();
    expect(retainedEventCount).toBe(1);
  });

  it("imports the same local envelope exactly once", async () => {
    const service = new LocalDataMigrationService({ childProfileId, client, ownerUserId });
    const envelope = createNumberCodeMigrationEnvelope([97]);

    const first = await service.migrate(envelope);
    const second = await service.migrate(envelope);

    expect(first.migrated).toBe(true);
    expect(first.counts.numberCodes).toBe(1);
    expect(second.migrated).toBe(false);
    expect(second.sourceFingerprint).toBe(first.sourceFingerprint);
    expect(await client.numberCode.count({ where: { childProfileId, number: 97 } })).toBe(1);
    expect(
      await client.dataMigrationReceipt.count({
        where: {
          childProfileId,
          storageKey: NUMBER_CODE_REPOSITORY_STORAGE_KEY,
          sourceFingerprint: first.sourceFingerprint,
        },
      }),
    ).toBe(1);
  });

  it("rolls back a local envelope and omits its receipt after a unique conflict", async () => {
    await client.numberCode.create({
      data: {
        childProfileId,
        number: 99,
        source: "CUSTOM",
        chinese: "Existing",
        english: "Existing",
        imageSource: "emoji:🧠",
        action: "Existing action",
        story: "Existing story",
      },
    });
    const service = new LocalDataMigrationService({ childProfileId, client, ownerUserId });
    const envelope = createNumberCodeMigrationEnvelope([98, 99]);

    await expect(service.migrate(envelope)).rejects.toMatchObject({
      code: "unique-conflict",
    });

    expect(await client.numberCode.count({ where: { childProfileId, number: 98 } })).toBe(0);
    expect(
      await client.dataMigrationReceipt.count({
        where: { childProfileId, storageKey: NUMBER_CODE_REPOSITORY_STORAGE_KEY },
      }),
    ).toBe(1);
  });

  function createNumberCodeMigrationEnvelope(numbers: readonly number[]) {
    return {
      storageKey: NUMBER_CODE_REPOSITORY_STORAGE_KEY,
      envelope: {
        schemaVersion: 1,
        overrides: numbers.map((number) => ({
          number,
          chinese: `编码 ${number}`,
          english: `Code ${number}`,
          imageSource: "emoji:🧠",
          action: `Action ${number}`,
          story: `Story ${number}`,
          updatedAt: "2026-07-16T00:00:00.000Z",
        })),
      },
    };
  }
});
