// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ReplyEditor } from "./reply-editor";

const original = JSON.stringify({
  kind: "memory-palace",
  title: "房间",
  places: [
    { name: "门口", content: "苹果", association: "" },
    { name: "书桌", content: "月亮", association: "" },
  ],
});
function setup() {
  const onSave = vi.fn();
  const onCancel = vi.fn();
  render(<ReplyEditor text={original} onSave={onSave} onCancel={onCancel} />);
  return { onSave, onCancel };
}
describe("palace reply editor", () => {
  it("edits structured fields and reorders without mutating the original", () => {
    const { onSave } = setup();
    fireEvent.change(screen.getByLabelText("内容标题"), { target: { value: "我的路线" } });
    fireEvent.click(screen.getAllByRole("button", { name: "地点前移" })[1]!);
    fireEvent.click(screen.getByRole("button", { name: "保留编辑副本" }));
    const saved = JSON.parse(onSave.mock.calls[0]![0]);
    expect(saved.title).toBe("我的路线");
    expect(saved.places[0].name).toBe("书桌");
    expect(JSON.parse(original).places[0].name).toBe("门口");
  });
  it("blocks incomplete new locations and retains editable input", () => {
    const { onSave } = setup();
    fireEvent.click(screen.getByRole("button", { name: "添加地点" }));
    fireEvent.click(screen.getByRole("button", { name: "保留编辑副本" }));
    expect(screen.getByRole("alert")).toBeVisible();
    expect(onSave).not.toHaveBeenCalled();
    expect(screen.getAllByLabelText("地点名称")).toHaveLength(3);
  });
  it("enforces two to twelve places and cancels without saving", () => {
    const { onSave, onCancel } = setup();
    expect(screen.getAllByRole("button", { name: "移除地点" })[0]).toBeDisabled();
    for (let i = 0; i < 10; i++) fireEvent.click(screen.getByRole("button", { name: "添加地点" }));
    expect(screen.getByRole("button", { name: "添加地点" })).toBeDisabled();
    fireEvent.click(screen.getByRole("button", { name: "取消编辑" }));
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onSave).not.toHaveBeenCalled();
  });
});
