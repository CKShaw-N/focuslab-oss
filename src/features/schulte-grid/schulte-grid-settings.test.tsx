// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { LocalStorageSchulteRepository } from "@/services";
import { SCHULTE_TRAINING_MODES } from "@/modules/schulte-grid";

import { SchulteGridSettings } from "./schulte-grid-settings";

describe("SchulteGridSettings", () => {
  beforeEach(() => localStorage.clear());

  it("persists a disabled size", async () => {
    const user = userEvent.setup();
    const repository = new LocalStorageSchulteRepository({ storage: localStorage });
    render(<SchulteGridSettings repository={repository} />);

    const switchControl = await screen.findByRole("switch", { name: /^启用 15×15/ });
    await user.click(switchControl);

    expect(await screen.findByText("已停用15×15")).toBeInTheDocument();
    expect((await repository.load()).settings.enabledSizes).toEqual([3, 4, 5, 6, 8, 10]);
  });

  it("prevents disabling the final available size", async () => {
    const user = userEvent.setup();
    const repository = new LocalStorageSchulteRepository({ storage: localStorage });
    await repository.saveSettings({ enabledSizes: [3], enabledModes: SCHULTE_TRAINING_MODES });
    render(<SchulteGridSettings repository={repository} />);

    const card = await screen.findByRole("heading", { name: "基础尺寸" });
    const section = card.closest("section");
    if (!section) throw new Error("Settings card not found");
    await user.click(within(section).getByRole("switch", { name: /^启用 3×3/ }));

    expect(screen.getByRole("alert")).toHaveTextContent("至少需要保留一个可用尺寸");
    expect((await repository.load()).settings.enabledSizes).toEqual([3]);
  });

  it("persists a disabled training mode and preserves all sizes", async () => {
    const user = userEvent.setup();
    const repository = new LocalStorageSchulteRepository({ storage: localStorage });
    render(<SchulteGridSettings repository={repository} />);

    await user.click(await screen.findByRole("switch", { name: /^启用 随机目标/ }));

    expect(await screen.findByText("已停用随机目标")).toBeInTheDocument();
    const snapshot = await repository.load();
    expect(snapshot.settings.enabledModes).not.toContain("random-target");
    expect(snapshot.settings.enabledSizes).toEqual([3, 4, 5, 6, 8, 10, 15]);
  });

  it("prevents disabling the final available training mode", async () => {
    const user = userEvent.setup();
    const repository = new LocalStorageSchulteRepository({ storage: localStorage });
    await repository.saveSettings({ enabledSizes: [3], enabledModes: ["standard-sequence"] });
    render(<SchulteGridSettings repository={repository} />);

    await user.click(await screen.findByRole("switch", { name: /^启用 标准顺序/ }));

    expect(screen.getByRole("alert")).toHaveTextContent("至少需要保留一种训练模式");
    expect((await repository.load()).settings.enabledModes).toEqual(["standard-sequence"]);
  });
});
