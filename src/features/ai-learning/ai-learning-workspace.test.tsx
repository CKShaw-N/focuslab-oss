// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { AiLearningWorkspace } from "./ai-learning-workspace";

const content = {
  kind: "flashcards",
  title: "日常问候",
  items: [{ frontText: "你好", backText: "hello", mnemonicHint: "" }],
};
function setup(connected = true) {
  const store = {
    list: vi.fn().mockResolvedValue([]),
    commitOnce: vi.fn().mockResolvedValue({ savedId: "saved" }),
  };
  const generate = vi.fn().mockResolvedValue(content);
  render(
    <AiLearningWorkspace
      store={store}
      {...(connected
        ? {
            models: [{ id: "local-test", label: "测试本机模型", recipient: "本机 Ollama" }],
            generate,
          }
        : {})}
    />,
  );
  return { store, generate };
}
async function createPreview() {
  fireEvent.change(screen.getByLabelText("学习材料"), { target: { value: "学习问候" } });
  fireEvent.change(screen.getByLabelText("条目数量"), { target: { value: "1" } });
  fireEvent.click(screen.getByLabelText(/我同意将上述材料/));
  fireEvent.click(screen.getByRole("button", { name: "生成学习草稿" }));
  await screen.findByLabelText("内容标题");
}
describe("AI learning workspace", () => {
  it("shows an honest unconfigured state and disables generation", async () => {
    setup(false);
    expect(screen.getByText(/尚未连接模型/)).toBeVisible();
    expect(screen.getByRole("button", { name: "生成学习草稿" })).toBeDisabled();
    await waitFor(() => expect(screen.getByText("还没有已保存内容。")).toBeVisible());
  });
  it("requires sending consent and review, and invalidates review after edits", async () => {
    const { generate, store } = setup();
    expect(screen.getByRole("button", { name: "生成学习草稿" })).toBeDisabled();
    await createPreview();
    expect(generate).toHaveBeenCalledOnce();
    expect(store.commitOnce).not.toHaveBeenCalled();
    const save = screen.getByRole("button", { name: "确认保存到学习库" });
    expect(save).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/我已核对内容/));
    fireEvent.change(screen.getByLabelText("第 1 项卡片背面"), { target: { value: "Hello!" } });
    expect(save).toBeDisabled();
    fireEvent.click(screen.getByLabelText(/我已核对内容/));
    fireEvent.click(save);
    await screen.findByRole("button", { name: "已保存" });
    expect(store.commitOnce).toHaveBeenCalledOnce();
    expect(store.commitOnce.mock.calls[0]![0].content.items[0].backText).toBe("Hello!");
  });
  it("preserves the preview on save failure and retries the same draft", async () => {
    const { store } = setup();
    store.commitOnce.mockRejectedValueOnce(new Error("disk failure"));
    await createPreview();
    fireEvent.click(screen.getByLabelText(/我已核对内容/));
    fireEvent.click(screen.getByRole("button", { name: "确认保存到学习库" }));
    await screen.findByText(/保存未确认/);
    expect(screen.getByLabelText("内容标题")).toHaveValue("日常问候");
    expect(screen.getByLabelText("内容标题")).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "重试保存" }));
    await screen.findByRole("button", { name: "已保存" });
    expect(store.commitOnce.mock.calls[0]![0]).toEqual(store.commitOnce.mock.calls[1]![0]);
  });
  it("does not render invalid provider content", async () => {
    const { generate } = setup();
    generate.mockResolvedValueOnce({ ...content, items: [] });
    fireEvent.change(screen.getByLabelText("学习材料"), { target: { value: "材料" } });
    fireEvent.click(screen.getByLabelText(/我同意将上述材料/));
    fireEvent.click(screen.getByRole("button", { name: "生成学习草稿" }));
    await screen.findByText(/生成失败或内容不符合要求/);
    expect(screen.queryByLabelText("内容标题")).not.toBeInTheDocument();
  });
});
