// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { Metadata } from "next";

import { PageHeader } from "@/components/layout/page-header";
import { SchulteGridSettings } from "@/features/schulte-grid";

export const metadata: Metadata = {
  title: "舒尔特方格设置",
};

export default function AdminSchulteGridSettingsPage() {
  return (
    <>
      <PageHeader
        description="控制儿童端可选择的方格尺寸和训练模式。每组至少保留一项，修改不会删除历史训练记录。"
        eyebrow="训练设置"
        title="舒尔特方格设置"
      />
      <SchulteGridSettings />
    </>
  );
}
