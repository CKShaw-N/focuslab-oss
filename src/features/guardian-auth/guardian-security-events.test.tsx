// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GuardianSecurityEvents } from "./guardian-security-events";

const eventId = "11111111-2222-4333-8444-555555555555";
const event = {
  acknowledgedAt: null,
  action: "guardian-device-session-created",
  archivedAt: null,
  description: "Chrome · Windows 已建立新的监护人登录会话。",
  id: eventId,
  occurredAt: "2026-07-17T12:00:00.000Z",
  severity: "warning",
  title: "新设备登录",
};

function pageResponse(overrides: Record<string, unknown> = {}) {
  return {
    events: [event],
    page: 1,
    pageSize: 5,
    preference: { minimumSeverity: "info" },
    totalCount: 1,
    totalPages: 1,
    unreadCount: 1,
    view: "active",
    ...overrides,
  };
}

describe("GuardianSecurityEvents", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows severity and marks an owned event as read", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(pageResponse()), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ acknowledgedCount: 1 }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify(
            pageResponse({
              events: [{ ...event, acknowledgedAt: "2026-07-17T13:00:00.000Z" }],
              unreadCount: 0,
            }),
          ),
          { status: 200 },
        ),
      );
    vi.stubGlobal("fetch", fetchMock);

    render(<GuardianSecurityEvents />);

    expect(await screen.findByText("新设备登录")).toBeInTheDocument();
    expect(screen.getByText("重要")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "将“新设备登录”标为已读" }));

    await waitFor(() => expect(screen.getByText(/当前未读：/)).toHaveTextContent("0"));
    expect(screen.getByRole("status")).toHaveTextContent("安全动态已标记为已读");
    expect(fetchMock).toHaveBeenNthCalledWith(2, "/api/guardian-security-events", {
      body: JSON.stringify({ eventId }),
      headers: { "content-type": "application/json" },
      method: "PATCH",
    });
  });

  it("archives an event without presenting a delete action", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(pageResponse()), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ affectedCount: 1, operation: "archive" }), {
          status: 200,
        }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(pageResponse({ events: [], totalCount: 0, unreadCount: 0 })), {
          status: 200,
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    render(<GuardianSecurityEvents />);

    await user.click(await screen.findByRole("button", { name: "归档“新设备登录”" }));

    await waitFor(() => expect(screen.getByText("暂无当前安全动态")).toBeInTheDocument());
    expect(screen.queryByRole("button", { name: /删除/ })).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("历史记录仍然保留");
  });

  it("saves a severity preference and reloads the first page", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(pageResponse()), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ minimumSeverity: "warning" }), { status: 200 }),
      )
      .mockResolvedValueOnce(
        new Response(JSON.stringify(pageResponse({ preference: { minimumSeverity: "warning" } })), {
          status: 200,
        }),
      );
    vi.stubGlobal("fetch", fetchMock);

    render(<GuardianSecurityEvents />);

    await user.selectOptions(await screen.findByLabelText("站内通知显示级别"), "warning");

    await waitFor(() =>
      expect(screen.getByRole("status")).toHaveTextContent("站内安全通知偏好已保存"),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(2, "/api/guardian-security-events", {
      body: JSON.stringify({ minimumSeverity: "warning" }),
      headers: { "content-type": "application/json" },
      method: "PUT",
    });
  });
});
