// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { Notebook } from "./notebook";
import { saveNote } from "./store";
vi.mock("./store", async (importOriginal) => ({
  ...(await importOriginal<typeof import("./store")>()),
  loadNotes: vi.fn().mockResolvedValue([
    {
      id: "note-1",
      title: "复习计划",
      body: "今天复习数字89",
      category: "学习",
      important: false,
      revision: 1,
      updatedAt: "2026-09-10T00:00:00.000Z",
      deleted: false,
    },
  ]),
  saveNote: vi.fn(),
}));
describe("notebook reopened fields", () => {
  it("adds and completes tasks through the existing save flow", async () => {
    vi.mocked(saveNote).mockImplementation(async (note) => ({
      ...note,
      revision: note.revision + 1,
    }));
    render(<Notebook />);
    fireEvent.click(await screen.findByRole("button", { name: "复习计划" }));
    fireEvent.change(screen.getByLabelText("新待办"), { target: { value: "阅读十分钟" } });
    fireEvent.click(screen.getByRole("button", { name: "添加待办" }));
    fireEvent.click(screen.getByRole("checkbox", { name: "阅读十分钟" }));
    fireEvent.click(screen.getByRole("button", { name: "立即保存 / 重试" }));
    await waitFor(() =>
      expect(saveNote).toHaveBeenCalledWith(
        expect.objectContaining({
          body: "今天复习数字89\n- [x] 阅读十分钟",
        }),
      ),
    );
    await screen.findByText("已保存", { exact: true });
    expect(screen.getByRole("checkbox", { name: "阅读十分钟" })).toBeChecked();
  });
  it("associates exact labels with persisted fields after reopening", async () => {
    render(<Notebook />);
    fireEvent.click(await screen.findByRole("button", { name: "复习计划" }));
    expect(screen.getByLabelText("笔记正文", { exact: true })).toHaveValue("今天复习数字89");
    expect(screen.getByLabelText("笔记标题", { exact: true })).toHaveValue("复习计划");
    expect(screen.getByLabelText("笔记分类", { exact: true })).toHaveValue("学习");
  });
});
