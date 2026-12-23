// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { beforeEach, describe, expect, it, vi } from "vitest";

import { createDefaultParentControlSnapshot } from "@/permissions";
import type { PortalRole } from "@/permissions";
import { getServerParentControlStore } from "@/services/parent-controls/parent-control-store";

const session = vi.hoisted(() => ({ role: "child" as PortalRole }));

vi.mock("@/services/identity/mock-session", () => ({
  getCurrentMockRole: () => Promise.resolve(session.role),
}));

import { GET as getChildAccess, POST as checkChildAccess } from "./child-access/route";
import {
  DELETE as deleteParentModule,
  GET as getParentControls,
  PUT as updateParentControls,
} from "./parent-controls/route";

describe("role and API access boundaries", () => {
  beforeEach(async () => {
    session.role = "child";
    await getServerParentControlStore().save(createDefaultParentControlSnapshot());
  });

  it("does not let a child read parent task status", async () => {
    const response = await getParentControls();
    expect(response.status).toBe(403);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("does not let a parent read the child permission API", async () => {
    session.role = "parent";
    const response = await getChildAccess();
    expect(response.status).toBe(403);
  });

  it("checks child module access against the server policy", async () => {
    const snapshot = await getServerParentControlStore().load();
    await getServerParentControlStore().save({
      ...snapshot,
      modulePolicies: snapshot.modulePolicies.map((policy) =>
        policy.moduleId === "schulte-grid" ? { ...policy, authorized: false } : policy,
      ),
      updatedAt: "2026-07-16T02:00:00.000Z",
    });
    const response = await checkChildAccess(
      new Request("http://localhost/api/child-access", {
        body: JSON.stringify({
          moduleId: "schulte-grid",
          nowMs: new Date(2026, 6, 16, 10).getTime(),
          usedTodayMinutes: 0,
        }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }),
    );

    expect(await response.json()).toEqual({ allowed: false, reason: "module-not-authorized" });
  });

  it("never exposes module uninstall through the parent API", async () => {
    session.role = "parent";
    const response = await deleteParentModule();
    expect(response.status).toBe(405);
  });

  it("rejects damaged, cross-origin, and non-JSON parent updates", async () => {
    session.role = "parent";

    const damaged = await updateParentControls(
      new Request("http://localhost/api/parent-controls", {
        body: "{",
        headers: { "content-type": "application/json" },
        method: "PUT",
      }),
    );
    const crossOrigin = await updateParentControls(
      new Request("http://localhost/api/parent-controls", {
        body: "{}",
        headers: {
          "content-type": "application/json",
          origin: "https://attacker.example",
        },
        method: "PUT",
      }),
    );
    const wrongType = await updateParentControls(
      new Request("http://localhost/api/parent-controls", {
        body: "{}",
        headers: { "content-type": "text/plain" },
        method: "PUT",
      }),
    );

    expect(damaged.status).toBe(400);
    expect(crossOrigin.status).toBe(403);
    expect(wrongType.status).toBe(415);
  });
});
