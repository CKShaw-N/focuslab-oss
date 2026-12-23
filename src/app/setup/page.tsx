// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { Metadata } from "next";

import { GuardianSetupGuide } from "@/features/guardian-auth";

export const metadata: Metadata = { title: "第一次设置" };

export default function GuardianSetupPage() {
  return <GuardianSetupGuide />;
}
