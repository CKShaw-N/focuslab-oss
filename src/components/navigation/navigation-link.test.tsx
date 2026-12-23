// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

import type { NavigationItem } from "@/types/navigation";

import { NavigationLink } from "./navigation-link";

const { usePathname } = vi.hoisted(() => ({ usePathname: vi.fn<() => string>() }));

vi.mock("next/navigation", () => ({ usePathname }));

const item: NavigationItem = {
  href: "/parent",
  icon: "users-three",
  label: "家长端",
};

describe("NavigationLink", () => {
  beforeEach(() => {
    usePathname.mockReturnValue("/child");
  });

  it("keeps an explicit accessible name when its visible label is hidden responsively", () => {
    render(<NavigationLink className="portal-link" item={item} />);

    expect(screen.getByRole("link", { name: "家长端" })).toHaveAttribute("href", "/parent");
  });
});
