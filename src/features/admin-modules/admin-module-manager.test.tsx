// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import { LocalStorageModuleRepository } from "@/services";

import { AdminModuleManager } from "./admin-module-manager";

function createRepository(): LocalStorageModuleRepository {
  let operationNumber = 0;
  return new LocalStorageModuleRepository({
    createId: () => `operation-${++operationNumber}`,
    now: () => new Date("2026-07-15T08:00:00.000Z"),
    storage: localStorage,
  });
}

function getModuleCard(moduleName: string): HTMLElement {
  const heading = screen.getByRole("heading", { name: moduleName });
  const card = heading.closest("section");
  if (!card) throw new Error(`Module card not found: ${moduleName}`);
  return card;
}

describe("AdminModuleManager", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("searches and filters the repository module list", async () => {
    const user = userEvent.setup();
    render(<AdminModuleManager repository={createRepository()} />);

    await screen.findByRole("heading", { name: "舒尔特方格" });
    await user.type(screen.getByRole("searchbox", { name: "搜索" }), "arithmetic");

    expect(screen.getByRole("heading", { name: "心算训练" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "舒尔特方格" })).not.toBeInTheDocument();

    await user.clear(screen.getByRole("searchbox", { name: "搜索" }));
    await user.selectOptions(screen.getByRole("combobox", { name: "分类" }), "language");

    expect(screen.getByRole("heading", { name: "语言学习" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "记忆卡片" })).not.toBeInTheDocument();
  });

  it("cancels uninstall without mutating the repository", async () => {
    const user = userEvent.setup();
    const repository = createRepository();
    render(<AdminModuleManager repository={repository} />);

    await screen.findByRole("heading", { name: "语言学习" });
    await user.click(within(getModuleCard("语言学习")).getByRole("button", { name: "卸载模块" }));
    expect(screen.getByRole("dialog", { name: "确认卸载模块" })).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "取消" }));

    expect(screen.queryByRole("dialog", { name: "确认卸载模块" })).not.toBeInTheDocument();
    const snapshot = await repository.load();
    expect(snapshot.modules.find((module) => module.id === "language-learning")?.status).toBe(
      "installed-active",
    );
    expect(snapshot.operationLogs).toHaveLength(0);
  });

  it("confirms uninstall, retains the module, and records the operation", async () => {
    const user = userEvent.setup();
    const repository = createRepository();
    render(<AdminModuleManager repository={repository} />);

    await screen.findByRole("heading", { name: "记忆卡片" });
    await user.click(within(getModuleCard("记忆卡片")).getByRole("button", { name: "卸载模块" }));
    await user.click(screen.getByRole("button", { name: "确认卸载" }));

    expect(await screen.findByText("已卸载记忆卡片，历史数据引用仍保留")).toBeInTheDocument();
    const snapshot = await repository.load();
    expect(snapshot.modules.find((module) => module.id === "flashcards")?.status).toBe(
      "uninstalled",
    );
    expect(snapshot.operationLogs[0]?.action).toBe("uninstalled");
  });

  it("persists switch changes for a refreshed manager", async () => {
    const user = userEvent.setup();
    const repository = createRepository();
    const firstRender = render(<AdminModuleManager repository={repository} />);

    await screen.findByRole("heading", { name: "心算训练" });
    await user.click(within(getModuleCard("心算训练")).getByRole("switch", { name: /^启用模块/ }));
    expect(await screen.findByText("已停用心算训练")).toBeInTheDocument();
    firstRender.unmount();

    render(<AdminModuleManager repository={createRepository()} />);
    await screen.findByRole("heading", { name: "心算训练" });
    expect(
      within(getModuleCard("心算训练")).getByRole("switch", { name: /^启用模块/ }),
    ).toHaveAttribute("aria-checked", "false");
  });

  it("links configurable modules to their validated settings route", async () => {
    render(<AdminModuleManager repository={createRepository()} />);

    await screen.findByRole("heading", { name: "舒尔特方格" });
    expect(
      within(getModuleCard("舒尔特方格")).getByRole("link", { name: "训练设置" }),
    ).toHaveAttribute("href", "/admin/modules/schulte-grid");
  });

  it("keeps ordering controls free of decorative background artwork", async () => {
    render(<AdminModuleManager repository={createRepository()} />);

    await screen.findByRole("heading", { name: "舒尔特方格" });
    const artwork = getModuleCard("舒尔特方格").querySelector<HTMLImageElement>(
      ".module-management-card__artwork",
    );
    expect(artwork).toBeNull();
  });
});
