// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { Button, Icon } from "@/components/ui";

export function GuardianLogoutButton() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);

  return (
    <Button
      aria-label="退出监护人中心并返回儿童端"
      isLoading={busy}
      size="sm"
      variant="ghost"
      onClick={() => {
        setBusy(true);
        void fetch("/api/guardian-session", { method: "DELETE" }).finally(() => {
          router.push("/child");
          router.refresh();
        });
      }}
    >
      <Icon name="sign-out" size="sm" />
      退出监护
    </Button>
  );
}
