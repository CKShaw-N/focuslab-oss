// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

export {
  decideCoachResponse,
  freshCoachProgress,
  loadCoachProgress,
  type CoachCard,
  type CoachModuleLink,
} from "./coach";
export { reportTrainingEvent, type TrainingEvent } from "./events";
export { LEARNING_FACTS, BREAK_TIPS } from "./facts";
export {
  MODULE_TRAINING_GROUPS,
  TRAINING_GROUP_LABELS,
  otherTrainingGroup,
  trainingGroupLabel,
  trainingGroupOf,
  type TrainingGroupId,
} from "./groups";
export { DEFAULT_TRAINING_COACH_SETTINGS, loadTrainingCoachSettings } from "./settings";
export { TrainingCoach } from "./training-coach";
export { TrainingRhythmSettings } from "./training-rhythm-settings";
