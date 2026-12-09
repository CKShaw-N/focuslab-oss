import { act, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { TrainingAccessLoading } from "./training-access-loading";
afterEach(() => vi.useRealTimers());
it("delays permission feedback without rendering protected content", () => {
  vi.useFakeTimers();
  const { unmount } = render(<TrainingAccessLoading />);
  expect(screen.queryByText("正在检查训练权限")).not.toBeInTheDocument();
  expect(screen.getByRole("region", { name: "加载训练" })).toHaveAttribute("aria-busy", "true");
  act(() => vi.advanceTimersByTime(300));
  expect(screen.getByText("正在检查训练权限")).toBeInTheDocument();
  unmount();
  expect(vi.getTimerCount()).toBe(0);
});
