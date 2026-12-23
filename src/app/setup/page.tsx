import type { Metadata } from "next";

import { GuardianSetupGuide } from "@/features/guardian-auth";

export const metadata: Metadata = { title: "第一次设置" };

export default function GuardianSetupPage() {
  return <GuardianSetupGuide />;
}
