// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { Icon } from "./icon";

describe("Icon", () => {
  it("renders a decorative icon with typed name, size, and weight classes", () => {
    const { container } = render(<Icon name="squares-four" size="lg" weight="fill" />);
    const icon = container.querySelector("i");

    expect(icon).toHaveAttribute("aria-hidden", "true");
    expect(icon).toHaveClass("app-icon", "ph-fill", "ph-squares-four", "app-icon--lg");
  });
});
