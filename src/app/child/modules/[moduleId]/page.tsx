// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { Metadata } from "next";

import { ChildModuleAccessGate, renderChildModuleContent } from "@/features";

import { moduleTitle } from "./module-title";

export interface ChildModulePageProps {
  readonly params: Promise<{ readonly moduleId: string }>;
}

export async function generateMetadata({ params }: ChildModulePageProps): Promise<Metadata> {
  const { moduleId } = await params;
  return { title: moduleTitle(moduleId) };
}

export default async function ChildModulePage({ params }: ChildModulePageProps) {
  const { moduleId } = await params;
  return (
    <ChildModuleAccessGate moduleId={moduleId}>
      {renderChildModuleContent(moduleId)}
    </ChildModuleAccessGate>
  );
}
