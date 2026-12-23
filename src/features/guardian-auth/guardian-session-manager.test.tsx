// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { GuardianSessionManager } from "./guardian-session-manager";

const productionSession = {
  account: { email: "parent@example.com", role: "PARENT" },
  authenticated: true,
  mode: "production",
  refreshAvailable: true,
};

describe("GuardianSessionManager", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    router.push.mockReset();
    router.refresh.mockReset();
  });

  it("shows the validated account and renews the current device session", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(productionSession), { status: 200 }))
      .mockResolvedValueOnce(new Response(JSON.stringify(productionSession), { status: 200 }));
    vi.stubGlobal("fetch", fetchMock);

    render(<GuardianSessionManager />);

    expect(await screen.findByText("parent@example.com")).toBeInTheDocument();
    expect(screen.getByText("自动续期")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "检查并续期" }));
    expect(await screen.findByRole("status")).toHaveTextContent("正式会话已安全续期");
    expect(fetchMock).toHaveBeenLastCalledWith("/api/guardian-session/refresh", {
      method: "POST",
    });
  });

  it("logs out the current device without exposing either token", async () => {
    const user = userEvent.setup();
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(productionSession), { status: 200 }))
      .mockResolvedValueOnce(
        new Response(JSON.stringify({ authenticated: false }), { status: 200 }),
      );
    vi.stubGlobal("fetch", fetchMock);

    render(<GuardianSessionManager />);
    await screen.findByText("parent@example.com");
    await user.click(screen.getByRole("button", { name: "退出当前会话" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/child"));
    expect(screen.queryByText("a".repeat(40))).not.toBeInTheDocument();
    expect(screen.queryByText("r".repeat(40))).not.toBeInTheDocument();
  });
});
