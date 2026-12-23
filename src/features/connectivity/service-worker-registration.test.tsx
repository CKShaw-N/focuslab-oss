// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ServiceWorkerRegistration } from "./service-worker-registration";

describe("ServiceWorkerRegistration", () => {
  afterEach(() => {
    Reflect.deleteProperty(navigator, "serviceWorker");
  });

  function stubServiceWorker() {
    const register = vi.fn().mockResolvedValue({});
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { register },
    });
    return register;
  }

  it("registers the offline worker when enabled", () => {
    const register = stubServiceWorker();
    render(<ServiceWorkerRegistration enabled />);
    expect(register).toHaveBeenCalledWith("/sw.js", { scope: "/" });
  });

  it("stays off in development", () => {
    const register = stubServiceWorker();
    render(<ServiceWorkerRegistration enabled={false} />);
    expect(register).not.toHaveBeenCalled();
  });
});
