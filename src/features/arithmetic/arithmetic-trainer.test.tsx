// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DEFAULT_ARITHMETIC_SETTINGS } from "@/modules/arithmetic";
import { LocalStorageArithmeticRepository } from "@/services";

import { ArithmeticTrainer } from "./arithmetic-trainer";

function createRepository(): LocalStorageArithmeticRepository {
  return new LocalStorageArithmeticRepository({ storage: localStorage });
}

async function startOneAddition(user: ReturnType<typeof userEvent.setup>) {
  await screen.findByRole("button", { name: "开始心算训练" });
  await user.selectOptions(screen.getByLabelText("运算类型"), "add");
  const count = screen.getByLabelText("题目数量");
  await user.clear(count);
  await user.type(count, "1");
  await user.click(screen.getByRole("button", { name: "开始心算训练" }));
}

describe("ArithmeticTrainer", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.useRealTimers());

  it("accepts an exact division with the remainder box left empty", async () => {
    const user = userEvent.setup();
    render(<ArithmeticTrainer repository={createRepository()} random={() => 0} />);
    await screen.findByRole("button", { name: "开始心算训练" });
    await user.click(screen.getByRole("button", { name: "调整题目" }));
    await user.selectOptions(screen.getByLabelText("运算类型"), "divide");
    const count = screen.getByLabelText("题目数量");
    await user.clear(count);
    await user.type(count, "1");
    await user.click(screen.getByRole("switch", { name: /允许除法余数/ }));
    await user.click(screen.getByRole("button", { name: "开始心算训练" }));
    expect(screen.getByLabelText("余数")).toBeInTheDocument();
    expect(screen.getByLabelText("你的答案")).toHaveFocus();
    await user.type(screen.getByLabelText("你的答案"), "1");
    await user.click(screen.getByRole("button", { name: "提交答案（Enter）" }));
    expect(await screen.findByText(/答对 1 题，答错 0 题/)).toBeInTheDocument();
  });

  it("shows a blocking error without overwriting invalid historical records", async () => {
    const key = "focuslab.arithmetic.v1";
    localStorage.setItem(key, "broken-private-history");
    render(<ArithmeticTrainer repository={createRepository()} />);
    expect(await screen.findByRole("alert")).toHaveTextContent("已停止读写");
    expect(screen.queryByRole("button", { name: "开始心算训练" })).not.toBeInTheDocument();
    expect(localStorage.getItem(key)).toBe("broken-private-history");
  });

  it("pauses on another tab's draft change and preserves both its draft and this page's notes", async () => {
    const user = userEvent.setup();
    render(<ArithmeticTrainer repository={createRepository()} random={() => 0} />);
    await startOneAddition(user);
    await user.type(screen.getByLabelText("草稿笔记"), "我的思路");
    const key = "focuslab.arithmetic.draft.v1";
    localStorage.setItem(key, "another-tab-draft");
    act(() =>
      window.dispatchEvent(
        new StorageEvent("storage", {
          key,
          newValue: "another-tab-draft",
          storageArea: localStorage,
        }),
      ),
    );
    expect(screen.getByRole("heading", { name: "另一个页面已更改心算进度" })).toBeInTheDocument();
    expect(screen.getByLabelText("此页草稿笔记（可复制）")).toHaveValue("我的思路");
    expect(screen.getByRole("button", { name: "提交答案（Enter）" })).toBeDisabled();
    expect(localStorage.getItem(key)).toBe("another-tab-draft");
  });

  it("detects changed storage before writing even without a storage event", async () => {
    const user = userEvent.setup();
    render(<ArithmeticTrainer repository={createRepository()} random={() => 0} />);
    await startOneAddition(user);
    localStorage.setItem("focuslab.arithmetic.draft.v1", "external");
    await user.type(screen.getByLabelText("草稿笔记"), "a");
    expect(
      await screen.findByRole("heading", { name: "另一个页面已更改心算进度" }),
    ).toBeInTheDocument();
    expect(localStorage.getItem("focuslab.arithmetic.draft.v1")).toBe("external");
  });

  it("does not discard a newer draft from another tab", async () => {
    const user = userEvent.setup();
    localStorage.setItem("focuslab.arithmetic.draft.v1", "broken");
    render(<ArithmeticTrainer repository={createRepository()} />);
    const clear = await screen.findByRole("button", { name: "清除无法读取的恢复记录" });
    localStorage.setItem("focuslab.arithmetic.draft.v1", "newer");
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    try {
      await user.click(clear);
      expect(localStorage.getItem("focuslab.arithmetic.draft.v1")).toBe("newer");
      expect(screen.getByRole("heading", { name: "另一个页面已更改心算进度" })).toBeInTheDocument();
    } finally {
      confirm.mockRestore();
    }
  });

  it("keeps corrupt recovery data until confirmed and preserves other data", async () => {
    const user = userEvent.setup();
    localStorage.setItem("focuslab.arithmetic.draft.v1", "broken");
    localStorage.setItem("unrelated-records", "keep");
    render(<ArithmeticTrainer repository={createRepository()} />);
    const clear = await screen.findByRole("button", { name: "清除无法读取的恢复记录" });
    expect(screen.getByRole("button", { name: "开始心算训练" })).toBeDisabled();
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    try {
      await user.click(clear);
      expect(localStorage.getItem("focuslab.arithmetic.draft.v1")).toBe("broken");
      confirm.mockReturnValue(true);
      await user.click(clear);
      expect(localStorage.getItem("focuslab.arithmetic.draft.v1")).toBeNull();
      expect(localStorage.getItem("unrelated-records")).toBe("keep");
      expect(screen.getByRole("button", { name: "开始心算训练" })).toBeEnabled();
    } finally {
      confirm.mockRestore();
    }
  });

  it("keeps training blocked when clearing recovery data fails", async () => {
    const user = userEvent.setup();
    localStorage.setItem("focuslab.arithmetic.draft.v1", "broken");
    render(<ArithmeticTrainer repository={createRepository()} />);
    const clear = await screen.findByRole("button", { name: "清除无法读取的恢复记录" });
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(true);
    const remove = vi.spyOn(Storage.prototype, "removeItem").mockImplementation(() => {
      throw new Error("denied");
    });
    try {
      await user.click(clear);
      expect(screen.getByText(/无法清除恢复记录，原数据已保留/)).toBeInTheDocument();
      expect(screen.getByRole("button", { name: "开始心算训练" })).toBeDisabled();
      expect(localStorage.getItem("focuslab.arithmetic.draft.v1")).toBe("broken");
    } finally {
      confirm.mockRestore();
      remove.mockRestore();
    }
  });

  it("submits an answer with Enter and records per-question timing", async () => {
    const user = userEvent.setup();
    const timestamps = [1_000, 2_500, 2_500, 3_000];
    const repository = createRepository();
    render(
      <ArithmeticTrainer
        createId={() => "fixed-id"}
        now={() => timestamps.shift() ?? 3_000}
        random={() => 0}
        repository={repository}
      />,
    );
    await startOneAddition(user);
    await user.type(screen.getByLabelText("你的答案"), "0{Enter}");
    expect(await screen.findByRole("heading", { name: "这组心算完成了" })).toBeInTheDocument();
    expect(screen.getByText("100%")).toBeInTheDocument();
    await waitFor(async () => {
      const snapshot = await repository.load();
      expect(snapshot.records[0]?.attempts[0]?.durationMs).toBe(1_500);
    });
  });

  it("validates answer input with Zod", async () => {
    const user = userEvent.setup();
    render(<ArithmeticTrainer random={() => 0} repository={createRepository()} />);
    await startOneAddition(user);
    await user.click(screen.getByRole("button", { name: "提交答案（Enter）" }));
    expect(screen.getByRole("alert")).toHaveTextContent("请输入整数");
  });

  it("allows retry after a failed result write and preserves recovery data", async () => {
    const user = userEvent.setup();
    const repository = createRepository();
    const save = vi
      .spyOn(repository, "saveRecord")
      .mockRejectedValueOnce(new Error("存储空间不足"));
    render(<ArithmeticTrainer random={() => 0} repository={repository} />);
    await startOneAddition(user);
    await user.type(screen.getByLabelText("你的答案"), "0{Enter}");
    await screen.findByRole("button", { name: "重试保存成绩" });
    expect(localStorage.getItem("focuslab.arithmetic.draft.v1")).not.toBeNull();
    expect(screen.getByRole("button", { name: "再来一次" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "重试保存成绩" }));
    await waitFor(() => expect(localStorage.getItem("focuslab.arithmetic.draft.v1")).toBeNull());
    expect(save).toHaveBeenCalledTimes(2);
    expect((await repository.load()).records).toHaveLength(1);
  });

  it("warns when automatic draft storage is unavailable", async () => {
    const user = userEvent.setup();
    render(<ArithmeticTrainer random={() => 0} repository={createRepository()} />);
    await startOneAddition(user);
    const write = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    await user.type(screen.getByLabelText("草稿笔记"), "保留这段文字");
    expect(screen.getByText(/保存失败：请勿刷新/)).toBeInTheDocument();
    expect(screen.getByLabelText("草稿笔记")).toHaveValue("保留这段文字");
    write.mockRestore();
    await user.type(screen.getByLabelText("草稿笔记"), "。");
    expect(screen.getByText("进度与草稿已保存到本机")).toBeInTheDocument();
  });

  it("restores an unfinished question, submitted attempts and unsent notes", async () => {
    const user = userEvent.setup();
    const repository = createRepository();
    const view = render(<ArithmeticTrainer random={() => 0} repository={repository} />);
    await screen.findByRole("button", { name: "开始心算训练" });
    await user.selectOptions(screen.getByLabelText("运算类型"), "add");
    await user.clear(screen.getByLabelText("题目数量"));
    await user.type(screen.getByLabelText("题目数量"), "2");
    await user.click(screen.getByRole("button", { name: "开始心算训练" }));
    await user.type(screen.getByLabelText("你的答案"), "0{Enter}");
    await user.type(screen.getByLabelText("草稿笔记"), "未提交的思路");
    await user.type(screen.getByLabelText("你的答案"), "0");
    view.unmount();
    render(<ArithmeticTrainer random={() => 0} repository={repository} />);
    await user.click(await screen.findByRole("button", { name: "恢复上次训练" }));
    expect(screen.getByLabelText("草稿笔记")).toHaveValue("未提交的思路");
    expect(screen.getByLabelText("你的答案")).toHaveValue("0");
    await user.click(screen.getByRole("button", { name: "提交答案（Enter）" }));
    await waitFor(async () =>
      expect((await repository.load()).records[0]?.attempts).toHaveLength(2),
    );
    await waitFor(() => expect(localStorage.getItem("focuslab.arithmetic.draft.v1")).toBeNull());
  });

  it("saves multiline notes and reinforces historical mistakes after remount", async () => {
    const user = userEvent.setup();
    const repository = createRepository();
    const view = render(<ArithmeticTrainer random={() => 0} repository={repository} />);
    await startOneAddition(user);
    await user.type(screen.getByLabelText("草稿笔记"), "500{Enter}文字笔记");
    expect(screen.getByLabelText("你的答案")).toBeInTheDocument();
    await user.type(screen.getByLabelText("你的答案"), "1{Enter}");
    await waitFor(async () =>
      expect((await repository.load()).records[0]?.attempts[0]?.note).toBe("500\n文字笔记"),
    );
    view.unmount();
    render(<ArithmeticTrainer random={() => 0} repository={repository} />);
    await user.click(await screen.findByRole("button", { name: "开始错题强化" }));
    await user.type(screen.getByLabelText("你的答案"), "0{Enter}");
    await waitFor(async () => expect((await repository.load()).records).toHaveLength(2));
    await user.click(screen.getByRole("button", { name: "再来一次" }));
    // With nothing left to fix, the reinforcement row steps out of the way.
    expect(screen.queryByRole("button", { name: "开始错题强化" })).not.toBeInTheDocument();
  });

  it("repeats wrong answers and supports another explicit wrong-answer retry", async () => {
    const user = userEvent.setup();
    let id = 0;
    render(
      <ArithmeticTrainer
        createId={() => `id-${(id += 1)}`}
        random={() => 0}
        repository={createRepository()}
      />,
    );
    await startOneAddition(user);
    await user.type(screen.getByLabelText("你的答案"), "1{Enter}");
    expect(screen.getByRole("status")).toHaveTextContent("答对 0 题，答错 1 题");
    await user.click(screen.getByRole("button", { name: "重练本轮错题" }));
    expect(screen.getByText("错题重练")).toBeInTheDocument();
    await user.type(screen.getByLabelText("你的答案"), "0{Enter}");
    expect(await screen.findByRole("heading", { name: "这组心算完成了" })).toBeInTheDocument();
    expect(screen.getByText("你的答案：1")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "重练本轮错题" }));
    expect(screen.getByText("错题重练")).toBeInTheDocument();
  });

  it("finishes safely when the configured time limit expires", async () => {
    const repository = createRepository();
    await repository.saveSettings({ ...DEFAULT_ARITHMETIC_SETTINGS, timeLimitSeconds: 1 });
    vi.useFakeTimers();
    render(<ArithmeticTrainer repository={repository} />);
    await act(async () => {
      await Promise.resolve();
      await Promise.resolve();
    });
    fireEvent.click(screen.getByRole("button", { name: "开始心算训练" }));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    fireEvent.change(screen.getByLabelText("草稿笔记"), {
      target: { value: "输入不能延长倒计时" },
    });
    await act(async () => {
      await vi.advanceTimersByTimeAsync(500);
    });
    expect(screen.getByText("时间到")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "这组心算完成了" })).toBeInTheDocument();
  });
});
