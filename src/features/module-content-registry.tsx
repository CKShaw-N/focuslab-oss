// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { ComponentType, ReactNode } from "react";

import { moduleIdSchema } from "@/module-system";

import { ArithmeticTrainer } from "./arithmetic";
import { LanguageLearningApp } from "./language-learning/language-learning-app";
import { MemoryPalaceApp } from "./memory-palace/memory-palace-app";
import { FlashcardsApp } from "./flashcards";
import { NumberMemoryApp } from "./number-memory";
import { SchulteGridTrainer } from "./schulte-grid";

export type ChildModuleContentRenderer = ComponentType;

const childModuleContentRenderers: Readonly<Record<string, ChildModuleContentRenderer>> =
  Object.freeze({
    "schulte-grid": SchulteGridTrainer,
    flashcards: FlashcardsApp,
    "number-memory": NumberMemoryApp,
    arithmetic: ArithmeticTrainer,
    "language-learning": LanguageLearningApp,
    "memory-palace": MemoryPalaceApp,
  });

export function getChildModuleContentRenderer(
  moduleIdInput: unknown,
): ChildModuleContentRenderer | null {
  const moduleId = moduleIdSchema.parse(moduleIdInput);
  return childModuleContentRenderers[moduleId] ?? null;
}

export function renderChildModuleContent(moduleIdInput: unknown): ReactNode {
  const Renderer = getChildModuleContentRenderer(moduleIdInput);
  return Renderer ? <Renderer /> : null;
}
