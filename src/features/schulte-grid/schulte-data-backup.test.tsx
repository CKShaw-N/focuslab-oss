// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { fireEvent, render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { SchulteDataBackup } from "./schulte-data-backup";

it("reports a failed raw read without claiming a successful backup", async () => {
  const onRead = vi.fn().mockRejectedValue(new Error("存储读取被拒绝"));
  render(<SchulteDataBackup onRead={onRead} />);
  fireEvent.click(screen.getByRole("button", { name: "下载舒尔特原始数据" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("存储读取被拒绝");
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
  expect(screen.getByRole("button", { name: "下载舒尔特原始数据" })).toBeEnabled();
  expect(onRead).toHaveBeenCalledTimes(1);
});
