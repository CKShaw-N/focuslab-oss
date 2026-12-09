import type { Metadata } from "next";

import { ChildModuleAccessGate, renderChildModuleContent } from "@/features";

export const metadata: Metadata = {
  title: "训练模块",
};

export interface ChildModulePageProps {
  readonly params: Promise<{ readonly moduleId: string }>;
}

export default async function ChildModulePage({ params }: ChildModulePageProps) {
  const { moduleId } = await params;
  return (
    <ChildModuleAccessGate moduleId={moduleId}>
      {renderChildModuleContent(moduleId)}
    </ChildModuleAccessGate>
  );
}
