// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { GuardianPasswordReset } from "./guardian-password-reset";

describe("GuardianPasswordReset", () => {
  afterEach(() => {
    window.history.replaceState(null, "", "/");
    vi.unstubAllGlobals();
  });

  it("rejects an invalid recovery fragment", async () => {
    window.history.replaceState(null, "", "/auth/reset");
    render(<GuardianPasswordReset />);

    expect(await screen.findByRole("alert")).toHaveTextContent("恢复链接无效或已经过期");
  });

  it("updates matching passwords and clears the recovery fragment", async () => {
    const token = "a".repeat(40);
    window.history.replaceState(null, "", `/auth/reset#type=recovery&access_token=${token}`);
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ updated: true }), {
        headers: { "content-type": "application/json" },
        status: 200,
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<GuardianPasswordReset />);

    await user.type(await screen.findByLabelText("新密码"), "new-valid-password");
    await user.type(screen.getByLabelText("确认新密码"), "new-valid-password");
    await user.click(screen.getByRole("button", { name: "保存新密码" }));

    await waitFor(() => expect(screen.getByRole("status")).toHaveTextContent("密码已经更新"));
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/guardian-password",
      expect.objectContaining({
        body: JSON.stringify({ accessToken: token, password: "new-valid-password" }),
      }),
    );
    expect(window.location.hash).toBe("");
  });
});
