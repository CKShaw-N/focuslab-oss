// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test, type Page } from "@playwright/test";

const currentSessionId = "11111111-2222-4333-8444-555555555555";

async function useGuardianRole(page: Page): Promise<void> {
  const response = await page.request.put("/api/mock-session", { data: { role: "parent" } });
  expect(response.ok()).toBe(true);
}

test("a guardian filters, paginates, archives, and restores security events", async ({ page }) => {
  await useGuardianRole(page);
  let minimumSeverity: "info" | "warning" | "critical" = "info";
  const archivedIds = new Set<string>();
  const events = Array.from({ length: 6 }, (_, index) => {
    const number = index + 1;
    return {
      acknowledgedAt: null,
      action: "guardian-device-session-created",
      archivedAt: null as string | null,
      description: `事件 ${number} 的安全说明`,
      id: `00000000-0000-4000-8000-${String(number).padStart(12, "0")}`,
      occurredAt: `2026-07-17T${String(12 - index).padStart(2, "0")}:00:00.000Z`,
      severity: index % 2 === 0 ? "warning" : "info",
      title: `安全事件 ${number}`,
    } as const;
  });

  await page.route("**/api/guardian-session", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      json: {
        account: { email: "parent@example.com", role: "PARENT" },
        authenticated: true,
        deviceSessionId: currentSessionId,
        mode: "production",
        refreshAvailable: true,
      },
    });
  });
  await page.route("**/api/guardian-device-sessions", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      json: { currentSessionId, sessions: [] },
    });
  });
  await page.route("**/api/guardian-security-events**", async (route) => {
    const request = route.request();
    if (request.method() === "PUT") {
      const body = request.postDataJSON() as { minimumSeverity: typeof minimumSeverity };
      minimumSeverity = body.minimumSeverity;
      await route.fulfill({ contentType: "application/json", json: { minimumSeverity } });
      return;
    }
    if (request.method() === "PATCH") {
      const body = request.postDataJSON() as {
        archiveEventId?: string;
        restoreEventId?: string;
      };
      if (body.archiveEventId) archivedIds.add(body.archiveEventId);
      if (body.restoreEventId) archivedIds.delete(body.restoreEventId);
      await route.fulfill({
        contentType: "application/json",
        json: {
          affectedCount: 1,
          operation: body.archiveEventId ? "archive" : "restore",
        },
      });
      return;
    }

    const url = new URL(request.url());
    const requestedPage = Number(url.searchParams.get("page") ?? "1");
    const pageSize = Number(url.searchParams.get("pageSize") ?? "5");
    const view = url.searchParams.get("view") === "archived" ? "archived" : "active";
    const severityRank = { critical: 2, info: 0, warning: 1 } as const;
    const eligible = events.filter((event) => {
      const archived = archivedIds.has(event.id);
      return (
        archived === (view === "archived") &&
        severityRank[event.severity] >= severityRank[minimumSeverity]
      );
    });
    const pageEvents = eligible
      .slice((requestedPage - 1) * pageSize, requestedPage * pageSize)
      .map((event) => ({
        ...event,
        archivedAt: archivedIds.has(event.id) ? "2026-07-17T13:00:00.000Z" : null,
      }));
    await route.fulfill({
      contentType: "application/json",
      json: {
        events: pageEvents,
        page: requestedPage,
        pageSize,
        preference: { minimumSeverity },
        totalCount: eligible.length,
        totalPages: Math.max(1, Math.ceil(eligible.length / pageSize)),
        unreadCount: events.filter(
          (event) =>
            !archivedIds.has(event.id) &&
            severityRank[event.severity] >= severityRank[minimumSeverity],
        ).length,
        view,
      },
    });
  });

  await page.goto("/parent/account");

  await expect(page.getByText("事件 1 的安全说明")).toBeVisible();
  await page.getByRole("button", { name: "下一页" }).click();
  await expect(page.getByText("事件 6 的安全说明")).toBeVisible();
  await page.getByRole("button", { name: "上一页" }).click();

  await page.getByLabel("站内通知显示级别").selectOption("warning");
  await expect(page.getByRole("status")).toContainText("通知偏好已保存");
  await expect(page.getByText("事件 2 的安全说明")).toHaveCount(0);

  await page.getByRole("button", { name: "归档“安全事件 1”" }).click();
  await expect(page.getByRole("status")).toContainText("历史记录仍然保留");
  await page.getByRole("radio", { name: "已归档动态" }).click();
  await expect(page.getByText("事件 1 的安全说明")).toBeVisible();
  await page.getByRole("button", { name: "恢复“安全事件 1”" }).click();
  await expect(page.getByText("暂无已归档动态")).toBeVisible();
});
