// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it } from "vitest";

import { Switch } from "./switch";

function ControlledSwitch() {
  const [checked, setChecked] = useState(false);

  return (
    <Switch
      checked={checked}
      description="用于测试键盘操作"
      label="专注提醒"
      onCheckedChange={setChecked}
    />
  );
}

describe("Switch", () => {
  it("toggles with the keyboard and exposes its state", async () => {
    const user = userEvent.setup();
    render(<ControlledSwitch />);

    const control = screen.getByRole("switch", { name: /专注提醒/ });
    expect(control).toHaveAttribute("aria-checked", "false");

    await user.tab();
    expect(control).toHaveFocus();
    await user.keyboard(" ");

    expect(control).toHaveAttribute("aria-checked", "true");
  });
});
