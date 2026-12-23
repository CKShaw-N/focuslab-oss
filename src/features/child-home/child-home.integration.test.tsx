// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it } from "vitest";

import { LocalStorageModuleRepository } from "@/services";

import { ChildHome } from "./child-home";
import { ChildModuleAccessGate } from "./child-module-access-gate";
import type { ChildAudience } from "./types";

const audience: ChildAudience = {
  age: 8,
  device: "desktop",
  parentAllowedModuleIds: null,
};

function createRepository(): LocalStorageModuleRepository {
  return new LocalStorageModuleRepository({
    createId: () => "child-operation",
    now: () => new Date("2026-07-15T08:00:00.000Z"),
    storage: localStorage,
  });
}

describe("ChildHome repository integration", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("reflects admin disable and re-enable changes after refresh", async () => {
    const repository = createRepository();
    await repository.setEnabled("arithmetic", false);

    const disabledView = render(<ChildHome audience={audience} repository={createRepository()} />);
    await screen.findByRole("link", { name: "开始舒尔特方格" });
    expect(screen.queryByRole("heading", { name: "心算训练" })).not.toBeInTheDocument();
    disabledView.unmount();

    await repository.setEnabled("arithmetic", true);
    render(<ChildHome audience={audience} repository={createRepository()} />);

    expect(await screen.findByRole("heading", { name: "心算训练" })).toBeInTheDocument();
  });

  it("reflects repository ordering on the generated module links", async () => {
    const repository = createRepository();
    await repository.moveModule("flashcards", "up");
    render(<ChildHome audience={audience} repository={createRepository()} />);

    await screen.findByRole("link", { name: "开始舒尔特方格" });
    expect(
      screen
        .getAllByRole("link", { name: /^开始|（开发中）$/ })
        .map((link) => link.getAttribute("href")),
    ).toEqual([
      "/child/modules/schulte-grid",
      "/child/modules/flashcards",
      "/child/modules/language-learning",
      "/child/modules/number-memory",
      "/child/modules/arithmetic",
      "/child/modules/memory-palace",
    ]);
  });

  it("denies direct access when a module is disabled", async () => {
    const repository = createRepository();
    await repository.setEnabled("arithmetic", false);

    render(
      <ChildModuleAccessGate
        audience={audience}
        moduleId="arithmetic"
        repository={createRepository()}
      />,
    );

    expect(await screen.findByRole("heading", { name: "这个训练目前已暂停" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { name: "心算训练" })).not.toBeInTheDocument();
  });

  it("denies direct access when the parent has not authorized a module", async () => {
    render(
      <ChildModuleAccessGate
        audience={{ ...audience, parentAllowedModuleIds: ["schulte-grid"] }}
        moduleId="arithmetic"
        repository={createRepository()}
      />,
    );

    expect(
      await screen.findByRole("heading", { name: "家长暂未开放这个训练" }),
    ).toBeInTheDocument();
  });

  it("renders only a placeholder for an accessible module", async () => {
    render(
      <ChildModuleAccessGate
        audience={audience}
        moduleId="arithmetic"
        repository={createRepository()}
      />,
    );

    expect(await screen.findByRole("heading", { name: "心算训练" })).toBeInTheDocument();
    expect(screen.getByText(/这个训练还在准备中/)).toBeInTheDocument();
    expect(screen.getByText("开发中 · 尚未开放")).toBeInTheDocument();
  });

  it("renders supplied module content only after the access check passes", async () => {
    render(
      <ChildModuleAccessGate
        audience={audience}
        moduleId="schulte-grid"
        repository={createRepository()}
      >
        <h1>舒尔特实际训练</h1>
      </ChildModuleAccessGate>,
    );

    expect(await screen.findByRole("heading", { name: "舒尔特实际训练" })).toBeInTheDocument();
    expect(screen.queryByText(/开发中 · 尚未开放/)).not.toBeInTheDocument();
  });
});
