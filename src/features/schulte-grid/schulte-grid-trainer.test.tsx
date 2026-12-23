// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { LocalStorageSchulteRepository } from "@/services";
import { SCHULTE_TRAINING_MODES } from "@/modules/schulte-grid";

import { SchulteGridTrainer } from "./schulte-grid-trainer";
import { ChildTrainingPermissionProvider } from "@/features/child-home/child-training-permission-context";
import { createDefaultParentControlSnapshot } from "@/permissions";

function createRepository(): LocalStorageSchulteRepository {
  return new LocalStorageSchulteRepository({ storage: localStorage });
}

describe("SchulteGridTrainer", () => {
  beforeEach(() => localStorage.clear());

  it.each([15, 30])(
    "handles the 900-second boundary with a %s minute policy",
    async (sessionMinutes) => {
      const repository = createRepository();
      await repository.saveSettings({ enabledSizes: [15], enabledModes: ["standard-sequence"] });
      let time = new Date("2026-09-27T12:00:00").getTime();
      const policy = {
        ...createDefaultParentControlSnapshot().modulePolicies.find(
          (item) => item.moduleId === "schulte-grid",
        )!,
        sessionMinutes,
      };
      render(
        <ChildTrainingPermissionProvider policy={policy}>
          <SchulteGridTrainer repository={repository} now={() => time} random={() => 0} />
        </ChildTrainingPermissionProvider>,
      );
      await screen.findByRole("button", { name: "开始训练" });
      vi.useFakeTimers();
      try {
        fireEvent.click(screen.getByRole("button", { name: "开始训练" }));
        fireEvent.click(screen.getByRole("button", { name: "数字 1" }));
        time += 900_000;
        act(() => {
          vi.advanceTimersByTime(100);
        });
        if (sessionMinutes === 15) {
          expect(screen.getByRole("button", { name: "已达时间上限" })).toBeDisabled();
          expect(screen.getByText(/并非卡死/)).toBeVisible();
          expect(screen.getByRole("progressbar")).toHaveAttribute("value", "1");
          fireEvent.click(screen.getByRole("button", { name: "数字 2" }));
          expect(screen.getByRole("progressbar")).toHaveAttribute("value", "1");
        } else {
          expect(screen.getByText("训练中")).toBeVisible();
          fireEvent.click(screen.getByRole("button", { name: "数字 2" }));
          expect(screen.getByRole("progressbar")).toHaveAttribute("value", "2");
          time += 1000;
          act(() => {
            vi.advanceTimersByTime(100);
          });
          expect(screen.getAllByText("901.0 秒")[0]).toBeVisible();
        }
      } finally {
        vi.useRealTimers();
      }
    },
  );

  it("runs arithmetic in 3x3 and saves a distinct mode without changing old settings", async () => {
    const repository = createRepository();
    await repository.saveSettings({ enabledSizes: [3, 5], enabledModes: SCHULTE_TRAINING_MODES });
    let time = 1000;
    render(
      <SchulteGridTrainer
        repository={repository}
        random={() => 0}
        now={() => time}
        createId={() => "arithmetic-record"}
      />,
    );
    fireEvent.change(await screen.findByLabelText("训练模式"), {
      target: { value: "arithmetic-add-subtract" },
    });
    expect(screen.getByLabelText("方格尺寸")).toHaveValue("3");
    expect(screen.getByRole("option", { name: "5×5", hidden: true })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "开始训练" }));
    expect(screen.getByRole("dialog")).toHaveAttribute("data-arithmetic", "true");
    for (let answer = 1; answer <= 9; answer++) {
      time += 100;
      const label = answer === 1 ? "2−1" : `1+${answer - 1}`;
      fireEvent.click(screen.getByRole("button", { name: `算式 ${label}` }));
    }
    await screen.findByText("成绩已自动保存");
    expect((await repository.load()).records[0]).toMatchObject({
      mode: "arithmetic-add-subtract",
      gridSize: 3,
      correctClicks: 9,
    });
  });

  it("keeps arithmetic disabled when 3x3 is forbidden", async () => {
    const repository = createRepository();
    await repository.saveSettings({ enabledSizes: [5], enabledModes: SCHULTE_TRAINING_MODES });
    render(<SchulteGridTrainer repository={repository} random={() => 0} />);
    expect(
      await screen.findByRole("option", { name: "算术·加减运算", hidden: true }),
    ).toBeDisabled();
  });

  it("does not silently enable new modes in existing settings", async () => {
    const repository = createRepository();
    await repository.saveSettings({ enabledSizes: [3], enabledModes: ["standard-sequence"] });
    render(<SchulteGridTrainer repository={repository} random={() => 0} />);
    expect(
      await screen.findByRole("option", { name: "算术·加减运算", hidden: true }),
    ).toBeDisabled();
    expect((await repository.load()).settings.enabledModes).toEqual(["standard-sequence"]);
  });

  it("disables a size that the administrator turned off", async () => {
    const repository = createRepository();
    await repository.saveSettings({
      enabledSizes: [3, 4, 5],
      enabledModes: SCHULTE_TRAINING_MODES,
    });
    render(<SchulteGridTrainer repository={repository} random={() => 0} />);

    expect(await screen.findByRole("option", { name: "15×15", hidden: true })).toBeDisabled();
  });

  it("renders all 225 cells for an enabled 15×15 grid", async () => {
    const repository = createRepository();
    await repository.saveSettings({ enabledSizes: [15], enabledModes: SCHULTE_TRAINING_MODES });
    render(<SchulteGridTrainer repository={repository} random={() => 0} />);

    const grid = await screen.findByRole("group", { name: "15乘15舒尔特方格" });
    expect(within(grid).getAllByRole("button")).toHaveLength(225);
    expect(screen.getByRole("option", { name: "15×15", hidden: true })).toBeEnabled();
  });

  it("supports keyboard selection, reset, completion, and saving", async () => {
    const user = userEvent.setup();
    const repository = createRepository();
    await repository.saveSettings({ enabledSizes: [3], enabledModes: SCHULTE_TRAINING_MODES });
    let nowMs = 0;
    render(
      <SchulteGridTrainer
        createId={() => "saved-record"}
        now={() => nowMs}
        random={() => 0}
        repository={repository}
      />,
    );

    await user.click(await screen.findByRole("button", { name: "开始训练" }));
    nowMs = 1000;
    const firstCell = screen.getByRole("button", { name: "数字 1" });
    firstCell.focus();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("progressbar")).toHaveAttribute("value", "1");

    await user.click(screen.getByRole("button", { name: "重置" }));
    expect(screen.getByRole("progressbar")).toHaveAttribute("value", "0");
    expect(screen.getByText("准备开始")).toBeInTheDocument();

    nowMs = 2000;
    await user.click(screen.getByRole("button", { name: "开始训练" }));
    for (let value = 1; value <= 9; value += 1) {
      nowMs += 1000;
      await user.click(screen.getByRole("button", { name: `数字 ${value}` }));
    }

    expect(screen.getByRole("heading", { name: "做完啦！" })).toBeInTheDocument();
    expect(screen.getByText(/成长报告/)).toBeInTheDocument();

    expect(await screen.findByText("成绩已自动保存")).toBeInTheDocument();
    const snapshot = await repository.load();
    expect(snapshot.records).toHaveLength(1);
    expect(snapshot.records[0]).toMatchObject({ id: "saved-record", accuracy: 100 });
  });

  it("shows an error and preserves the target after a wrong click", async () => {
    const user = userEvent.setup();
    const repository = createRepository();
    await repository.saveSettings({ enabledSizes: [3], enabledModes: SCHULTE_TRAINING_MODES });
    render(<SchulteGridTrainer repository={repository} random={() => 0} />);

    await user.click(await screen.findByRole("button", { name: "开始训练" }));
    await user.click(screen.getByRole("button", { name: "数字 2" }));

    expect(screen.getByText("目标不匹配，请寻找数字 1。")).toBeInTheDocument();
    expect(screen.getByRole("progressbar")).toHaveAttribute("value", "0");
    expect(screen.getByRole("button", { name: "数字 1" })).toBeEnabled();
  });

  it("keeps completed cells visually unchanged unless marking is enabled", async () => {
    const user = userEvent.setup();
    const repository = createRepository();
    await repository.saveSettings({ enabledSizes: [3], enabledModes: SCHULTE_TRAINING_MODES });
    render(<SchulteGridTrainer repository={repository} random={() => 0} />);

    await user.click(await screen.findByRole("button", { name: "开始训练" }));
    const firstCell = screen.getByRole("button", { name: "数字 1" });
    await user.click(firstCell);

    expect(firstCell).toBeDisabled();
    expect(firstCell).not.toHaveAttribute("data-completed");

    // During a round the switch waits behind the focus bar's handle.
    await user.click(screen.getByRole("button", { name: "显示控制按钮" }));
    await user.click(screen.getByRole("switch", { name: /标记已选数字/ }));
    expect(firstCell).toHaveAttribute("data-completed", "true");
  });

  it("switches strategies without adding mode-specific judgment to the component", async () => {
    const user = userEvent.setup();
    const repository = createRepository();
    await repository.saveSettings({ enabledSizes: [3], enabledModes: SCHULTE_TRAINING_MODES });
    render(<SchulteGridTrainer repository={repository} random={() => 0} />);

    await user.selectOptions(await screen.findByLabelText("训练模式"), "reverse-sequence");
    expect(screen.getByText("倒序", { selector: ".training-header__eyebrow" })).toBeInTheDocument();
    expect(
      screen.getByText("9", { selector: ".schulte-trainer__status strong" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "开始训练" }));
    await user.click(screen.getByRole("button", { name: "数字 9" }));
    expect(screen.getByRole("progressbar")).toHaveAttribute("value", "1");
  });

  it("renders color mode with a symbol and an accessible text label", async () => {
    const user = userEvent.setup();
    render(<SchulteGridTrainer repository={createRepository()} random={() => 0} />);

    await user.selectOptions(await screen.findByLabelText("训练模式"), "color-rule");
    expect(screen.getByRole("button", { name: "蓝色圆点 1" })).toHaveTextContent("●1");
    expect(
      screen.getByText("●1", { selector: ".schulte-trainer__status strong" }),
    ).toBeInTheDocument();
  });

  it("marks distraction-free sessions for reduced presentation", async () => {
    const user = userEvent.setup();
    render(<SchulteGridTrainer repository={createRepository()} random={() => 0} />);

    await user.selectOptions(await screen.findByLabelText("训练模式"), "distraction-free");
    await user.click(screen.getByRole("button", { name: "开始训练" }));
    expect(document.querySelector(".schulte-trainer")).toHaveAttribute(
      "data-distraction-free",
      "true",
    );
  });

  it("pauses and resumes through visible controls", async () => {
    const user = userEvent.setup();
    render(<SchulteGridTrainer repository={createRepository()} random={() => 0} />);

    await user.click(await screen.findByRole("button", { name: "开始训练" }));
    await user.click(screen.getByRole("button", { name: "暂停" }));
    expect(screen.getByText("训练已暂停，计时器不会继续累加。")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "继续" }));
    expect(screen.getByRole("button", { name: "暂停" })).toBeInTheDocument();
  });

  it("cleans up the running timer when leaving the page", async () => {
    const clearIntervalSpy = vi.spyOn(window, "clearInterval");
    const view = render(<SchulteGridTrainer repository={createRepository()} random={() => 0} />);

    fireEvent.click(await screen.findByRole("button", { name: "开始训练" }));
    view.unmount();

    expect(clearIntervalSpy).toHaveBeenCalled();
    clearIntervalSpy.mockRestore();
  });

  it("enters fullscreen and exits with Escape", async () => {
    const user = userEvent.setup();
    const fullscreenElementDescriptor = Object.getOwnPropertyDescriptor(
      document,
      "fullscreenElement",
    );
    const exitFullscreenDescriptor = Object.getOwnPropertyDescriptor(document, "exitFullscreen");
    const requestFullscreenDescriptor = Object.getOwnPropertyDescriptor(
      HTMLElement.prototype,
      "requestFullscreen",
    );
    let activeFullscreenElement: Element | null = null;
    const requestFullscreen = vi.fn(async () => {
      activeFullscreenElement = document.querySelector(".schulte-trainer");
      document.dispatchEvent(new Event("fullscreenchange"));
    });
    const exitFullscreen = vi.fn(async () => {
      activeFullscreenElement = null;
      document.dispatchEvent(new Event("fullscreenchange"));
    });

    Object.defineProperty(document, "fullscreenElement", {
      configurable: true,
      get: () => activeFullscreenElement,
    });
    Object.defineProperty(document, "exitFullscreen", {
      configurable: true,
      value: exitFullscreen,
    });
    Object.defineProperty(HTMLElement.prototype, "requestFullscreen", {
      configurable: true,
      value: requestFullscreen,
    });

    try {
      render(<SchulteGridTrainer repository={createRepository()} random={() => 0} />);
      await user.click(await screen.findByRole("button", { name: "进入全屏" }));
      expect(requestFullscreen).toHaveBeenCalledOnce();
      expect(await screen.findByRole("button", { name: "退出全屏" })).toBeInTheDocument();

      fireEvent.keyDown(document, { key: "Escape" });
      await waitFor(() => expect(exitFullscreen).toHaveBeenCalledOnce());
      expect(await screen.findByRole("button", { name: "进入全屏" })).toBeInTheDocument();
    } finally {
      if (fullscreenElementDescriptor) {
        Object.defineProperty(document, "fullscreenElement", fullscreenElementDescriptor);
      } else {
        Reflect.deleteProperty(document, "fullscreenElement");
      }
      if (exitFullscreenDescriptor) {
        Object.defineProperty(document, "exitFullscreen", exitFullscreenDescriptor);
      } else {
        Reflect.deleteProperty(document, "exitFullscreen");
      }
      if (requestFullscreenDescriptor) {
        Object.defineProperty(
          HTMLElement.prototype,
          "requestFullscreen",
          requestFullscreenDescriptor,
        );
      } else {
        Reflect.deleteProperty(HTMLElement.prototype, "requestFullscreen");
      }
    }
  });
});
