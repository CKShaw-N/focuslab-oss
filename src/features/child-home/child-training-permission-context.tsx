// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { createContext, useContext, type ReactNode } from "react";

import type { ModuleAccessPolicy } from "@/permissions";

const ChildTrainingPermissionContext = createContext<ModuleAccessPolicy | null>(null);

export interface ChildTrainingPermissionProviderProps {
  readonly children: ReactNode;
  readonly policy: ModuleAccessPolicy | null;
}

export function ChildTrainingPermissionProvider({
  children,
  policy,
}: ChildTrainingPermissionProviderProps) {
  return (
    <ChildTrainingPermissionContext.Provider value={policy}>
      {children}
    </ChildTrainingPermissionContext.Provider>
  );
}

export function useChildTrainingPermission(): ModuleAccessPolicy | null {
  return useContext(ChildTrainingPermissionContext);
}
