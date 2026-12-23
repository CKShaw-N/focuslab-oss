// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

export { ChildHome, type ChildHomeProps } from "./child-home";
export { ChildModuleAccessGate, type ChildModuleAccessGateProps } from "./child-module-access-gate";
export {
  ChildTrainingPermissionProvider,
  useChildTrainingPermission,
} from "./child-training-permission-context";
export { createDefaultChildAudience, deviceFromViewportWidth } from "./audience";
export { childAudienceSchema, viewportWidthSchema } from "./schemas";
export { getChildModuleAvailability, selectChildHomeModules } from "./selectors";
export type { ChildAudience, ChildModuleAvailability, ChildModuleCardModel } from "./types";
