import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

const router = vi.hoisted(() => ({ push: vi.fn(), refresh: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => router }));

import { GuardianAccessButton } from "./guardian-access-button";

describe("GuardianAccessButton", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    router.push.mockReset();
    router.refresh.mockReset();
  });

  it("keeps the protected entry compact and validates password input", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    render(<GuardianAccessButton />);

    await user.click(screen.getByRole("button", { name: "打开监护人入口" }));
    expect(screen.getByRole("dialog", { name: "进入监护人中心" })).toBeInTheDocument();
    await user.type(screen.getByLabelText("监护人密码"), "short");
    await user.click(screen.getByRole("button", { name: "验证并进入" }));

    expect(screen.getByText("密码至少需要 8 个字符")).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("enters the unified guardian center after server verification", async () => {
    const user = userEvent.setup();
    const fetchMock = vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ authenticated: true }), {
          headers: { "content-type": "application/json" },
          status: 200,
        }),
      );
    vi.stubGlobal("fetch", fetchMock);
    render(<GuardianAccessButton />);

    await user.click(screen.getByRole("button", { name: "打开监护人入口" }));
    await user.type(screen.getByLabelText("监护人邮箱（正式账户）"), "Parent@Example.com");
    await user.type(screen.getByLabelText("监护人密码"), "valid-password");
    await user.click(screen.getByRole("button", { name: "验证并进入" }));

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/parent"));
    expect(router.refresh).toHaveBeenCalledOnce();
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/guardian-session",
      expect.objectContaining({
        body: JSON.stringify({ email: "parent@example.com", password: "valid-password" }),
      }),
    );
  });

  it("shows an owner-only password reset guide without exposing the old password", async () => {
    const user = userEvent.setup();
    render(<GuardianAccessButton />);

    await user.click(screen.getByRole("button", { name: "打开监护人入口" }));
    await user.click(screen.getByRole("button", { name: "忘记密码？" }));

    expect(screen.getByRole("dialog", { name: "重置监护人密码" })).toBeInTheDocument();
    expect(screen.getByText("npm.cmd run guardian:credentials -- 新密码")).toBeInTheDocument();
    expect(screen.queryByLabelText("监护人密码")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "返回密码输入" }));
    expect(screen.getByRole("dialog", { name: "进入监护人中心" })).toBeInTheDocument();
  });

  it("requests a production password recovery without revealing account existence", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ accepted: true }), {
          headers: { "content-type": "application/json" },
          status: 200,
        }),
      ),
    );
    render(<GuardianAccessButton />);

    await user.click(screen.getByRole("button", { name: "打开监护人入口" }));
    await user.click(screen.getByRole("button", { name: "忘记密码？" }));
    await user.type(screen.getByLabelText("监护人邮箱"), "parent@example.com");
    await user.click(screen.getByRole("button", { name: "发送重置邮件" }));

    expect(
      await screen.findByText("如果该邮箱已关联监护人账户，重置邮件将很快送达。"),
    ).toBeInTheDocument();
  });
});
