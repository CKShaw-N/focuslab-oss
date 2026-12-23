// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

export {
  LocalStorageModuleRepository,
  MODULE_REPOSITORY_STORAGE_KEY,
  createBrowserModuleRepository,
  type LocalStorageModuleRepositoryOptions,
} from "./modules/local-storage-module-repository";
export {
  LocalStorageSchulteRepository,
  SCHULTE_REPOSITORY_STORAGE_KEY,
  createBrowserSchulteRepository,
  type LocalStorageSchulteRepositoryOptions,
} from "./schulte-grid/local-storage-schulte-repository";
export {
  HttpParentControlRepository,
  createBrowserParentControlRepository,
  type ParentControlRepository,
} from "./parent-controls/http-parent-control-repository";
export {
  MemoryParentControlStore,
  getServerParentControlStore,
  type ParentControlStore,
} from "./parent-controls/parent-control-store";
export { loadChildAccessSnapshot } from "./parent-controls/child-access-client";
export {
  FLASHCARD_REPOSITORY_STORAGE_KEY,
  LocalStorageFlashcardRepository,
  createBrowserFlashcardRepository,
  type LocalStorageFlashcardRepositoryOptions,
} from "./flashcards/local-storage-flashcard-repository";
export {
  NUMBER_CODE_REPOSITORY_STORAGE_KEY,
  LocalStorageNumberCodeRepository,
  createBrowserNumberCodeRepository,
  type LocalStorageNumberCodeRepositoryOptions,
} from "./number-memory/local-storage-number-code-repository";
export {
  ARITHMETIC_REPOSITORY_STORAGE_KEY,
  LocalStorageArithmeticRepository,
  createBrowserArithmeticRepository,
  type LocalStorageArithmeticRepositoryOptions,
} from "./arithmetic/local-storage-arithmetic-repository";
