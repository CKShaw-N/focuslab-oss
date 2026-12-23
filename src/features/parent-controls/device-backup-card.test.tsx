// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { IDBFactory } from "fake-indexeddb";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { DeviceBackupCard } from "./device-backup-card";

describe("DeviceBackupCard", () => {
  beforeEach(() => {
    localStorage.clear();
    vi.stubGlobal("indexedDB", new IDBFactory());
  });
  afterEach(() => vi.unstubAllGlobals());

  it("previews a backup and asks before replacing anything", async () => {
    localStorage.setItem("focuslab.schulte-grid.v1", "current");
    render(<DeviceBackupCard />);
    const file = new File(
      [
        JSON.stringify({
          format: "focuslab-device-backup",
          version: 1,
          createdAt: "2026-12-20T08:00:00.000Z",
          localStorage: { "focuslab.schulte-grid.v1": "from backup" },
          databases: [],
        }),
      ],
      "backup.json",
      { type: "application/json" },
    );
    await userEvent.upload(screen.getByLabelText("从备份恢复"), file);

    expect(await screen.findByText(/1 项设置与成绩/)).toBeInTheDocument();
    expect(localStorage.getItem("focuslab.schulte-grid.v1")).toBe("current");

    await userEvent.click(screen.getByRole("button", { name: "取消" }));
    expect(screen.queryByText(/1 项设置与成绩/)).not.toBeInTheDocument();
    expect(localStorage.getItem("focuslab.schulte-grid.v1")).toBe("current");
  });

  it("explains a file that is not a backup", async () => {
    render(<DeviceBackupCard />);
    await userEvent.upload(
      screen.getByLabelText("从备份恢复"),
      new File(["hello"], "notes.json", { type: "application/json" }),
    );
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent("不是 FocusLab 的整机备份"),
    );
  });
});
