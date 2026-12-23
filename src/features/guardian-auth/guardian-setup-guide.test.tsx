// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { GuardianSetupGuide } from "./guardian-setup-guide";

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    headers: { "content-type": "application/json" },
    status,
  });
}

describe("GuardianSetupGuide", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    router.push.mockReset();
  });

  it("walks a parent through password and code, one step at a time", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) =>
      Promise.resolve(
        init?.method === "POST" ? json({ status: "done" }) : json({ status: "needed" }),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    render(<GuardianSetupGuide />);

    await user.click(await screen.findByRole("button", { name: "开始设置" }));
    await user.type(screen.getByLabelText("监护密码"), "family-password");
    await user.type(screen.getByLabelText("再输一次"), "family-passw0rd");
    await user.click(screen.getByRole("button", { name: "下一步" }));
    expect(screen.getByText("两次输入的不一样，再输一次吧。")).toBeInTheDocument();

    await user.clear(screen.getByLabelText("再输一次"));
    await user.type(screen.getByLabelText("再输一次"), "family-password");
    await user.click(screen.getByRole("button", { name: "下一步" }));

    expect(screen.getByRole("heading", { name: "确认是你" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("6 位设置码"), "123 456");
    await user.click(screen.getByRole("button", { name: "完成设置" }));

    expect(await screen.findByRole("heading", { name: "设好了！" })).toBeInTheDocument();
    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/guardian-setup",
      expect.objectContaining({
        body: JSON.stringify({ code: "123456", password: "family-password" }),
      }),
    );
    await user.click(screen.getByRole("button", { name: "进入家长中心" }));
    expect(router.push).toHaveBeenCalledWith("/parent");
  });

  it("shows the server's reason when the code is wrong", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn((_input: RequestInfo | URL, init?: RequestInit) =>
        Promise.resolve(
          init?.method === "POST"
            ? json({ error: "设置码不对。" }, 403)
            : json({ status: "needed" }),
        ),
      ),
    );
    render(<GuardianSetupGuide />);
    await user.click(await screen.findByRole("button", { name: "开始设置" }));
    await user.type(screen.getByLabelText("监护密码"), "family-password");
    await user.type(screen.getByLabelText("再输一次"), "family-password");
    await user.click(screen.getByRole("button", { name: "下一步" }));
    await user.type(screen.getByLabelText("6 位设置码"), "000000");
    await user.click(screen.getByRole("button", { name: "完成设置" }));
    expect(await screen.findByText("设置码不对。")).toBeInTheDocument();
  });

  it("says so when the password is already set", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(json({ status: "done" }))),
    );
    render(<GuardianSetupGuide />);
    expect(await screen.findByRole("heading", { name: "监护密码已经设好了" })).toBeInTheDocument();
  });
});
