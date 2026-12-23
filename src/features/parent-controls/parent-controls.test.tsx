// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { createDefaultParentControlSnapshot } from "@/permissions";
import { MemoryParentControlStore, type ParentControlRepository } from "@/services";

import { ParentModules } from "./parent-modules";
import { ParentOverview } from "./parent-overview";
import { ParentReports } from "./parent-reports";
import { ParentTasks } from "./parent-tasks";

describe("parent controls", () => {
  it("shows a repository error instead of an endless loading state", async () => {
    const repository: ParentControlRepository = {
      load: vi.fn().mockRejectedValue(new Error("家长数据暂时不可用")),
      save: vi.fn(),
    };

    render(<ParentOverview repository={repository} />);

    expect(await screen.findByRole("alert")).toHaveTextContent("家长数据暂时不可用");
  });

  it("shows the empty state and creates a validated task", async () => {
    const user = userEvent.setup();
    const repository = new MemoryParentControlStore();

    render(<ParentTasks repository={repository} />);

    expect(await screen.findByText("还没有训练任务")).toBeVisible();
    await user.type(screen.getByRole("textbox", { name: "任务名称" }), "晚间专注训练");
    await user.click(screen.getByRole("button", { name: "添加任务" }));

    expect(await screen.findByRole("status")).toHaveTextContent("训练任务已创建");
    expect(screen.getByRole("heading", { name: "晚间专注训练" })).toBeVisible();
    expect(screen.getByRole("switch", { name: "待完成" })).toBeEnabled();
  });

  it("updates a module authorization through the repository", async () => {
    const user = userEvent.setup();
    const repository = new MemoryParentControlStore();

    render(<ParentModules repository={repository} />);

    const moduleCard = await waitFor(() => {
      const element = document.querySelector<HTMLElement>('[data-module-id="schulte-grid"]');
      expect(element).not.toBeNull();
      return element as HTMLElement;
    });
    const permissionSwitch = within(moduleCard).getByRole("switch", {
      name: /^允许儿童使用/,
    });
    expect(permissionSwitch).toHaveAttribute("aria-checked", "true");

    await user.click(permissionSwitch);

    expect(await screen.findByRole("status")).toHaveTextContent("模块权限已保存");
    expect(permissionSwitch).toHaveAttribute("aria-checked", "false");
  });

  it("calculates task completion statistics for reports", async () => {
    const snapshot = createDefaultParentControlSnapshot();
    const repository = new MemoryParentControlStore({
      ...snapshot,
      tasks: [
        {
          id: "task-complete",
          title: "已完成任务",
          frequency: "daily",
          moduleId: "schulte-grid",
          targetMinutes: 10,
          completed: true,
          createdAt: "2026-07-16T00:00:00.000Z",
        },
        {
          id: "task-open",
          title: "待完成任务",
          frequency: "weekly",
          moduleId: "arithmetic",
          targetMinutes: 15,
          completed: false,
          createdAt: "2026-07-16T00:00:00.000Z",
        },
      ],
      updatedAt: "2026-07-16T00:00:00.000Z",
    });

    render(<ParentReports repository={repository} />);

    expect(await screen.findByText("50%")).toBeVisible();
    expect(screen.getByText("任务总数").nextElementSibling).toHaveTextContent("2");
    expect(screen.getByText("已完成").nextElementSibling).toHaveTextContent("1");
  });
});
