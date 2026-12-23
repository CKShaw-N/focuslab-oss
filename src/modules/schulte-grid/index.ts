// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

export {
  DEFAULT_SCHULTE_SETTINGS,
  SCHULTE_BASIC_GRID_SIZES,
  SCHULTE_GRID_SIZES,
  SCHULTE_LARGE_GRID_SIZES,
  SCHULTE_MAX_CELL_COUNT,
  SCHULTE_REPOSITORY_SCHEMA_VERSION,
  SCHULTE_TRAINING_MODE,
  SCHULTE_TRAINING_MODES,
} from "./constants";
export {
  calculateAverage,
  calculateSchulteAccuracy,
  createSchulteTrainingRecord,
  createShuffledSchulteGrid,
  firstEnabledSchulteSize,
} from "./engine";
export { analyzeSchulteSession } from "./analysis";
export { calculateSchulteGridLayout } from "./layout";
export {
  SCHULTE_TRAINING_MODE_STRATEGIES,
  firstEnabledSchulteMode,
  getSchulteTrainingModeStrategy,
  numberToAlphabetLabel,
} from "./modes";
export { schulteGridManifest } from "./manifest";
export type {
  SchulteGridSize,
  SchulteGridLayout,
  SchulteGridLayoutInput,
  SchulteRepository,
  SchulteRepositorySnapshot,
  SchulteSessionAction,
  SchulteSessionState,
  SchulteSessionStatus,
  SchulteSettings,
  SchulteCellTone,
  SchulteErrorPosition,
  SchulteFatigueTrend,
  SchulteModeResult,
  SchulteTrainingMode,
  SchulteTrainingAnalysis,
  SchulteTrainingCell,
  SchulteTrainingRound,
  SchulteTrainingTarget,
  SchulteTrainingRecord,
  TrainingModeStrategy,
  RandomSource,
} from "./types";
export {
  schulteCompletedAtSchema,
  schulteGridSizeSchema,
  schulteGridLayoutInputSchema,
  schulteTrainingModeSchema,
  schulteTrainingAnalysisSchema,
  schulteRecordIdSchema,
  schulteRepositoryEnvelopeSchema,
  schulteSettingsSchema,
  schulteTrainingRecordSchema,
  type SchulteRepositoryEnvelope,
} from "./schemas";
export { createInitialSchulteSession, getSchulteElapsedMs, schulteSessionReducer } from "./session";
