// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { parentControlSnapshotSchema, type ParentControlSnapshot } from "@/permissions";

export interface ParentControlRepository {
  load(): Promise<ParentControlSnapshot>;
  save(input: unknown): Promise<ParentControlSnapshot>;
}

async function parseResponse(response: Response): Promise<ParentControlSnapshot> {
  const body: unknown = await response.json();
  if (!response.ok) throw new Error("家长控制服务暂时不可用");
  return parentControlSnapshotSchema.parse(body);
}

export class HttpParentControlRepository implements ParentControlRepository {
  async load(): Promise<ParentControlSnapshot> {
    return parseResponse(await fetch("/api/parent-controls", { cache: "no-store" }));
  }

  async save(input: unknown): Promise<ParentControlSnapshot> {
    const snapshot = parentControlSnapshotSchema.parse(input);
    return parseResponse(
      await fetch("/api/parent-controls", {
        body: JSON.stringify(snapshot),
        headers: { "content-type": "application/json" },
        method: "PUT",
      }),
    );
  }
}

export function createBrowserParentControlRepository(): ParentControlRepository {
  if (typeof window === "undefined") {
    throw new Error("Browser parent control repository is only available in the browser");
  }
  return new HttpParentControlRepository();
}
