// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { act, render } from "@testing-library/react";
import { useRef, useState } from "react";
import { afterEach, describe, expect, it } from "vitest";

import { useTrainingFocus } from "./use-training-focus";

function Surface({ active }: { readonly active: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  useTrainingFocus(active, ref);
  return (
    <div ref={ref} tabIndex={-1}>
      <button
        aria-expanded={open}
        className="focus-bar__handle"
        type="button"
        onClick={() => setOpen((value) => !value)}
      >
        controls
      </button>
    </div>
  );
}

describe("useTrainingFocus back gesture", () => {
  afterEach(() => {
    window.history.replaceState(null, "");
  });

  it("adds one history entry and opens the controls instead of leaving", () => {
    const before = window.history.length;
    const { getByRole } = render(<Surface active />);
    expect(window.history.length).toBe(before + 1);
    expect(window.history.state).toMatchObject({ focusLabTraining: true });

    act(() => {
      window.dispatchEvent(new PopStateEvent("popstate", { state: null }));
    });

    expect(getByRole("button", { name: "controls" })).toHaveAttribute("aria-expanded", "true");
    expect(window.history.state).toMatchObject({ focusLabTraining: true });
  });

  it("does nothing while the training screen is closed", () => {
    const before = window.history.length;
    render(<Surface active={false} />);
    expect(window.history.length).toBe(before);
  });
});
