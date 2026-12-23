// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { Button } from "./button";
import { Modal } from "./modal";

function ModalHarness() {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      <Button onClick={() => setIsOpen(true)}>打开设置</Button>
      <Modal isOpen={isOpen} title="设置" onClose={() => setIsOpen(false)}>
        <Button>保存</Button>
      </Modal>
    </>
  );
}

describe("Modal", () => {
  it("announces its title, moves focus inside, and closes with Escape", async () => {
    const user = userEvent.setup();
    const handleClose = vi.fn();

    render(
      <Modal isOpen title="确认信息" onClose={handleClose}>
        <Button>完成</Button>
      </Modal>,
    );

    const dialog = await screen.findByRole("dialog", { name: "确认信息" });
    expect(dialog).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "关闭对话框" })).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it("closes when the accessible close button is activated", async () => {
    const user = userEvent.setup();
    const handleClose = vi.fn();

    render(
      <Modal isOpen title="设置" onClose={handleClose}>
        <p>设置内容</p>
      </Modal>,
    );

    await user.click(await screen.findByRole("button", { name: "关闭对话框" }));
    expect(handleClose).toHaveBeenCalledTimes(1);
  });

  it("keeps keyboard focus inside and restores it after closing", async () => {
    const user = userEvent.setup();
    render(<ModalHarness />);

    const openButton = screen.getByRole("button", { name: "打开设置" });
    await user.click(openButton);

    const closeButton = await screen.findByRole("button", { name: "关闭对话框" });
    expect(closeButton).toHaveFocus();

    await user.keyboard("{Shift>}{Tab}{/Shift}");
    expect(screen.getByRole("button", { name: "保存" })).toHaveFocus();

    await user.keyboard("{Escape}");
    expect(openButton).toHaveFocus();
  });
});
