// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GuardianDeviceSessions } from "./guardian-device-sessions";

const currentSessionId = "11111111-2222-4333-8444-555555555555";
const otherSessionId = "22222222-3333-4444-8555-666666666666";

function session(id: string, current: boolean, status = "ACTIVE") {
  return {
    createdAt: "2026-07-17T00:00:00.000Z",
    current,
    deviceLabel: current ? "Chrome · Windows" : "Safari · iPhone",
    expiresAt: "2026-08-16T00:00:00.000Z",
    id,
    lastSeenAt: "2026-07-17T01:00:00.000Z",
    revocationReason: status === "REVOKED" ? "REMOTE" : null,
    revokedAt: status === "REVOKED" ? "2026-07-17T02:00:00.000Z" : null,
    status,
  };
}

const initial = {
  currentSessionId,
  sessions: [session(currentSessionId, true), session(otherSessionId, false)],
};

describe("GuardianDeviceSessions", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("shows the current device and remotely exits another device after confirmation", async () => {
    const user = userEvent.setup();
    const updated = {
      currentSessionId,
      sessions: [session(currentSessionId, true), session(otherSessionId, false, "REVOKED")],
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(initial), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ revoked: true }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(updated), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    render(<GuardianDeviceSessions />);

    expect(await screen.findByText("Chrome · Windows")).toBeInTheDocument();
    expect(screen.getByText("当前设备")).toBeInTheDocument();
    expect(screen.getAllByRole("button", { name: "退出此设备" })).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "退出此设备" }));
    expect(screen.getByRole("dialog", { name: "退出其他设备？" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "确认退出" }));

    await waitFor(() => expect(screen.getByText("已远程退出")).toBeInTheDocument());
    expect(fetchMock).toHaveBeenNthCalledWith(2, "/api/guardian-device-sessions", {
      body: JSON.stringify({ sessionId: otherSessionId }),
      headers: { "content-type": "application/json" },
      method: "DELETE",
    });
  });

  it("renames an active device and refreshes the safe session list", async () => {
    const user = userEvent.setup();
    const renamed = {
      currentSessionId,
      sessions: [
        session(currentSessionId, true),
        { ...session(otherSessionId, false), deviceLabel: "家庭平板" },
      ],
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(initial), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(
          JSON.stringify({
            deviceLabel: "家庭平板",
            renamed: true,
            sessionId: otherSessionId,
          }),
          { status: 200 },
        ),
      )
      .mockResolvedValueOnce(new Response(JSON.stringify(renamed), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    render(<GuardianDeviceSessions />);

    await screen.findByText("Safari · iPhone");
    await user.click(screen.getByRole("button", { name: "重命名设备 2：Safari · iPhone" }));
    const input = screen.getByRole("textbox", { name: "设备名称" });
    await user.clear(input);
    await user.type(input, "家庭平板");
    await user.click(screen.getByRole("button", { name: "保存名称" }));

    expect(await screen.findByText("家庭平板")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("设备已重命名为“家庭平板”");
    expect(fetchMock).toHaveBeenNthCalledWith(2, "/api/guardian-device-sessions", {
      body: JSON.stringify({ deviceLabel: "家庭平板", sessionId: otherSessionId }),
      headers: { "content-type": "application/json" },
      method: "PATCH",
    });
  });

  it("exits every other active device while retaining the current session", async () => {
    const user = userEvent.setup();
    const updated = {
      currentSessionId,
      sessions: [session(currentSessionId, true), session(otherSessionId, false, "REVOKED")],
    };
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(initial), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify({ revokedCount: 1 }), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(updated), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    render(<GuardianDeviceSessions />);

    const bulkButton = await screen.findByRole("button", { name: "退出所有其他设备" });
    await user.click(bulkButton);
    expect(screen.getByRole("dialog", { name: "退出所有其他设备？" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "退出其他设备" }));

    await waitFor(() => expect(screen.getByText("已远程退出")).toBeInTheDocument());
    expect(screen.getByRole("status")).toHaveTextContent(
      "已安全退出 1 个其他设备；历史记录仍会保留。",
    );
    expect(fetchMock).toHaveBeenNthCalledWith(2, "/api/guardian-device-sessions", {
      body: JSON.stringify({ scope: "other-active" }),
      headers: { "content-type": "application/json" },
      method: "DELETE",
    });
  });
});
