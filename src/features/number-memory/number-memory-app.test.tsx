// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/services/number-memory/local-number-images", () => ({
  NUMBER_IMAGES_CHANGED: "focuslab:number-images-changed",
  readNumberImage: vi.fn().mockResolvedValue(null),
}));

import { LocalStorageNumberCodeRepository } from "@/services";

import { NumberMemoryApp } from "./number-memory-app";

function createRepository(): LocalStorageNumberCodeRepository {
  return new LocalStorageNumberCodeRepository({
    storage: localStorage,
    now: () => new Date("2026-07-16T03:00:00.000Z"),
  });
}

describe("NumberMemoryApp", () => {
  beforeEach(() => localStorage.clear());

  it("customizes one code and restores its system default", async () => {
    const user = userEvent.setup();
    render(<NumberMemoryApp random={() => 0} repository={createRepository()} />);

    await user.click(await screen.findByRole("button", { name: "编辑 00 编码" }));
    const chineseInput = screen.getByLabelText("中文编码");
    await user.clear(chineseInput);
    await user.type(chineseInput, "金色足球");
    await user.click(screen.getByRole("button", { name: "保存自定义编码" }));

    expect(await screen.findByText("自定义编码")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "金色足球" })).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "恢复这条默认编码" }));
    await user.click(screen.getByRole("button", { name: "恢复默认" }));
    expect(await screen.findByText("系统默认")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "足球和足球" })).toBeInTheDocument();
  });

  it("keeps the code catalog and selected details in one split workspace", async () => {
    render(<NumberMemoryApp repository={createRepository()} />);

    expect(await screen.findByRole("region", { name: "数字编码列表" })).toBeInTheDocument();
    expect(screen.getByRole("region", { name: "当前数字编码详情" })).toHaveAttribute(
      "data-number-code",
      "00",
    );
  });

  it("supports both directions of choice association", async () => {
    const user = userEvent.setup();
    render(<NumberMemoryApp random={() => 0} repository={createRepository()} />);
    await user.click(await screen.findByRole("tab", { name: "选择训练" }));
    await user.click(screen.getByRole("button", { name: "开始选择训练" }));
    await user.click(screen.getByRole("button", { name: "选择图像 足球和足球" }));
    expect(screen.getByRole("status")).toHaveTextContent("回答正确");

    await user.selectOptions(screen.getByLabelText("选择训练模式"), "image-to-number");
    await user.click(screen.getByRole("button", { name: "选择数字 00" }));
    expect(screen.getByRole("status")).toHaveTextContent("回答正确");
  });

  it("runs reverse continuous-number recall", async () => {
    const user = userEvent.setup();
    const values = [0.01, 0.22, 0.33, 0.44, 0.05, 0.66, 0.77, 0.88];
    render(<NumberMemoryApp random={() => values.shift() ?? 0} repository={createRepository()} />);
    await user.click(await screen.findByRole("tab", { name: "连续数字" }));
    await user.click(screen.getByRole("button", { name: "开始连续数字训练" }));
    await user.selectOptions(screen.getByLabelText("回忆方向"), "sequence-reverse");
    const sequence = screen.getByRole("group", { name: "待记忆数字序列" });
    expect(sequence).toHaveAttribute("data-sequence", "05 66 77 88");
    await user.click(screen.getByRole("button", { name: "开始回忆" }));
    await user.type(screen.getByLabelText("按倒序输入"), "88 77 66 05");
    await user.click(screen.getByRole("button", { name: "暂停并返回" }));
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(document.body.style.overflow).not.toBe("hidden");
    await user.click(screen.getByRole("button", { name: "继续连续数字训练" }));
    expect(screen.getByLabelText("按倒序输入")).toHaveValue("88 77 66 05");
    await user.click(screen.getByRole("button", { name: "检查答案" }));
    expect(screen.getByRole("status")).toHaveTextContent("回答正确");
  });

  it("shows validated JSON import errors", async () => {
    const user = userEvent.setup();
    render(<NumberMemoryApp repository={createRepository()} />);
    await user.type(await screen.findByLabelText("导入 JSON"), "not-json");
    await user.click(screen.getByRole("button", { name: "导入并合并" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("导入内容不是有效 JSON");
  });
});
