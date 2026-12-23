// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import {
  createModulePolicyFixture,
  createParentControlSnapshotFixture,
} from "./parent-control-factory";

describe("parent control test factory", () => {
  it("creates schema-valid defaults with explicit overrides", () => {
    const snapshot = createParentControlSnapshotFixture({
      child: { id: "child-42", name: "小北" },
      modulePolicies: [createModulePolicyFixture({ authorized: false })],
    });

    expect(snapshot.child).toMatchObject({ id: "child-42", name: "小北", age: 8 });
    expect(snapshot.modulePolicies[0]).toMatchObject({
      moduleId: "schulte-grid",
      authorized: false,
    });
  });
});
