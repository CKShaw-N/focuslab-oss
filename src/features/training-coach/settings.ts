// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

/** Kept in this browser, so a parent sets it on the device the child trains on. */
export const TRAINING_COACH_SETTINGS_KEY = "focuslab.training-coach-settings.v1";

export const trainingCoachSettingsSchema = z
  .object({
    /** Minutes in one group, in one sitting, before the coach suggests the other group. 0 = off. */
    rotationMinutes: z.number().int().min(0).max(120),
    /** Questions in one sitting before the coach suggests a short break. 0 = off. */
    breakEveryQuestions: z.number().int().min(0).max(500),
    /** Minutes of training in one sitting before the coach suggests a short break. 0 = off. */
    breakEveryMinutes: z.number().int().min(0).max(240),
    /** Show "你知道吗" facts at natural breaks. */
    funFacts: z.boolean(),
  })
  .strict();

export type TrainingCoachSettings = z.infer<typeof trainingCoachSettingsSchema>;

export const DEFAULT_TRAINING_COACH_SETTINGS: TrainingCoachSettings = {
  rotationMinutes: 15,
  breakEveryQuestions: 30,
  breakEveryMinutes: 25,
  funFacts: true,
};

type StoragePort = Pick<Storage, "getItem" | "setItem">;

export function loadTrainingCoachSettings(storage: StoragePort): TrainingCoachSettings {
  try {
    const raw = storage.getItem(TRAINING_COACH_SETTINGS_KEY);
    if (raw === null) return DEFAULT_TRAINING_COACH_SETTINGS;
    const stored: unknown = JSON.parse(raw);
    // Fields added later fall back to their defaults.
    const parsed = trainingCoachSettingsSchema.safeParse(
      typeof stored === "object" && stored !== null
        ? { ...DEFAULT_TRAINING_COACH_SETTINGS, ...stored }
        : stored,
    );
    return parsed.success ? parsed.data : DEFAULT_TRAINING_COACH_SETTINGS;
  } catch {
    return DEFAULT_TRAINING_COACH_SETTINGS;
  }
}

export function saveTrainingCoachSettings(
  storage: StoragePort,
  settings: TrainingCoachSettings,
): TrainingCoachSettings {
  const parsed = trainingCoachSettingsSchema.parse(settings);
  storage.setItem(TRAINING_COACH_SETTINGS_KEY, JSON.stringify(parsed));
  return parsed;
}
