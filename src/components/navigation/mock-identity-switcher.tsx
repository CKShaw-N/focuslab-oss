// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

import { Select } from "@/components/ui";
import { portalRoleSchema, type PortalRole } from "@/permissions";
import { z } from "zod";

const roleOptions = [
  { value: "child", label: "儿童身份" },
  { value: "parent", label: "家长身份" },
  { value: "admin", label: "管理员身份" },
] as const;

const mockSessionResponseSchema = z
  .object({
    enabled: z.boolean(),
    role: portalRoleSchema,
  })
  .strict();

export function MockIdentitySwitcher() {
  const router = useRouter();
  const [enabled, setEnabled] = useState(false);
  const [role, setRole] = useState<PortalRole>("child");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void fetch("/api/mock-session", { cache: "no-store" })
      .then(async (response) => {
        const body: unknown = await response.json();
        const parsed = mockSessionResponseSchema.safeParse(body);
        if (!cancelled && parsed.success) {
          setEnabled(parsed.data.enabled);
          setRole(parsed.data.role);
        }
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, []);

  const changeRole = async (nextRole: PortalRole) => {
    setBusy(true);
    try {
      const response = await fetch("/api/mock-session", {
        body: JSON.stringify({ role: nextRole }),
        headers: { "content-type": "application/json" },
        method: "PUT",
      });
      if (!response.ok) throw new Error("无法切换模拟身份");
      setRole(nextRole);
      router.push(`/${nextRole}`);
      router.refresh();
    } finally {
      setBusy(false);
    }
  };

  if (!enabled) return null;

  return (
    <div className="mock-identity">
      <Select
        aria-label="当前模拟身份"
        disabled={busy}
        label="模拟身份"
        options={roleOptions}
        value={role}
        onChange={(event) => {
          const nextRole = portalRoleSchema.parse(event.currentTarget.value);
          void changeRole(nextRole);
        }}
      />
    </div>
  );
}
