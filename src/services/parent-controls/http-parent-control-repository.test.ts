// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { afterEach, describe, expect, it, vi } from "vitest";

import { createParentControlSnapshotFixture } from "@/tests/factories/parent-control-factory";

import {
  HttpParentControlRepository,
  createBrowserParentControlRepository,
} from "./http-parent-control-repository";

describe("HTTP parent control repository", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("loads and validates a server snapshot", async () => {
    const snapshot = createParentControlSnapshotFixture();
    const fetchMock = vi.fn(() => Promise.resolve(Response.json(snapshot, { status: 200 })));
    vi.stubGlobal("fetch", fetchMock);

    await expect(new HttpParentControlRepository().load()).resolves.toEqual(snapshot);
    expect(fetchMock).toHaveBeenCalledWith("/api/parent-controls", {
      cache: "no-store",
    });
  });

  it("validates saves before sending them and rejects invalid responses", async () => {
    const repository = new HttpParentControlRepository();
    const fetchMock = vi.fn(() =>
      Promise.resolve(Response.json({ unsafe: true }, { status: 200 })),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(repository.save({ child: "<script>" })).rejects.toBeDefined();
    expect(fetchMock).not.toHaveBeenCalled();

    await expect(repository.load()).rejects.toBeDefined();
  });

  it("creates a browser repository only when a browser is available", () => {
    expect(createBrowserParentControlRepository()).toBeInstanceOf(HttpParentControlRepository);
  });
});
