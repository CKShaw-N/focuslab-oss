// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { OfflineNotice } from "./offline-notice";

function setOnline(value: boolean) {
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(value);
  window.dispatchEvent(new Event(value ? "online" : "offline"));
}

describe("OfflineNotice", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it("stays out of the way while online", () => {
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    const { container } = render(<OfflineNotice />);
    expect(container).toBeEmptyDOMElement();
  });

  it("tells a child what still works when the network drops, and when it is back", () => {
    vi.useFakeTimers();
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    render(<OfflineNotice />);

    act(() => setOnline(false));
    expect(screen.getByRole("status")).toHaveTextContent("网络断开了，别担心");
    expect(screen.getByText("这一页还能接着练，成绩会先存在这台设备上。")).toBeInTheDocument();

    act(() => setOnline(true));
    expect(screen.getByRole("status")).toHaveTextContent("网络回来啦！");

    act(() => vi.advanceTimersByTime(4_000));
    expect(screen.queryByRole("status")).not.toBeInTheDocument();
  });
});
