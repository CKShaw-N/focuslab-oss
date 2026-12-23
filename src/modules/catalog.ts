// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { ModuleRegistry } from "@/module-system";

import { arithmeticManifest } from "./arithmetic/manifest";
import { flashcardsManifest } from "./flashcards/manifest";
import { languageLearningManifest } from "./language-learning/manifest";
import { memoryPalaceManifest } from "./memory-palace/manifest";
import { numberMemoryManifest } from "./number-memory/manifest";
import { schulteGridManifest } from "./schulte-grid/manifest";

export const initialModuleManifests = [
  schulteGridManifest,
  languageLearningManifest,
  flashcardsManifest,
  numberMemoryManifest,
  arithmeticManifest,
  memoryPalaceManifest,
] as const;

export function createInitialModuleRegistry(): ModuleRegistry {
  return new ModuleRegistry(initialModuleManifests);
}
