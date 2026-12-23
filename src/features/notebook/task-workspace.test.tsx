// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { TaskWorkspace } from "./task-workspace";
import { loadNotes, saveNote } from "./store";
vi.mock("./store", () => ({
  loadNotes: vi.fn().mockResolvedValue([
    {
      id: "00000000-0000-4000-8000-000000000001",
      title: "旧笔记",
      body: "保留备注\n- [ ] 阅读",
      category: "",
      important: false,
      deleted: false,
      revision: 1,
      updatedAt: "2026-09-16T00:00:00.000Z",
    },
  ]),
  saveNote: vi.fn(async (note) => ({ ...note, revision: note.revision + 1 })),
}));
it("shows legacy tasks, preserves remarks when completing and undoing", async () => {
  render(<TaskWorkspace />);
  fireEvent.click(await screen.findByRole("button", { name: "阅读" }));
  expect(screen.getByText("保留备注")).toBeInTheDocument();
  fireEvent.click(screen.getByRole("checkbox", { name: "完成：阅读" }));
  await screen.findByText("任务已完成");
  expect(saveNote).toHaveBeenCalledWith(expect.objectContaining({ body: "保留备注\n- [x] 阅读" }));
  fireEvent.click(screen.getByRole("button", { name: "撤销完成" }));
  await screen.findByText("已撤销完成");
  expect(saveNote).toHaveBeenLastCalledWith(
    expect.objectContaining({ body: "保留备注\n- [ ] 阅读" }),
  );
});
it("adds directly without requiring the notebook editor", async () => {
  render(<TaskWorkspace />);
  await screen.findByRole("button", { name: "阅读" });
  fireEvent.change(screen.getByLabelText("快速添加待办"), { target: { value: "口算练习" } });
  fireEvent.click(screen.getByRole("button", { name: "添加" }));
  await waitFor(() =>
    expect(screen.getByRole("heading", { name: "口算练习" })).toBeInTheDocument(),
  );
});
it("keeps the entered task when an injected repository rejects a write", async () => {
  const repository = {
    load: loadNotes,
    save: vi.fn().mockRejectedValue(new Error("存储空间不足")),
  };
  render(<TaskWorkspace repository={repository} />);
  await screen.findByRole("button", { name: "阅读" });
  fireEvent.change(screen.getByLabelText("快速添加待办"), { target: { value: "不要丢失" } });
  fireEvent.click(screen.getByRole("button", { name: "添加" }));
  await screen.findByRole("alert");
  expect(screen.getByLabelText("快速添加待办")).toHaveValue("不要丢失");
  expect(screen.queryByRole("heading", { name: "不要丢失" })).not.toBeInTheDocument();
});
