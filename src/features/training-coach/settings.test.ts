// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import {
  DEFAULT_TRAINING_COACH_SETTINGS,
  TRAINING_COACH_SETTINGS_KEY,
  loadTrainingCoachSettings,
  saveTrainingCoachSettings,
} from "./settings";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
}

describe("training coach settings", () => {
  it("defaults, saves and fills in fields added later", () => {
    const storage = memoryStorage();
    expect(loadTrainingCoachSettings(storage)).toEqual(DEFAULT_TRAINING_COACH_SETTINGS);
    saveTrainingCoachSettings(storage, { ...DEFAULT_TRAINING_COACH_SETTINGS, rotationMinutes: 10 });
    expect(loadTrainingCoachSettings(storage).rotationMinutes).toBe(10);
    storage.setItem(TRAINING_COACH_SETTINGS_KEY, JSON.stringify({ funFacts: false }));
    expect(loadTrainingCoachSettings(storage)).toEqual({
      ...DEFAULT_TRAINING_COACH_SETTINGS,
      funFacts: false,
    });
  });

  it("ignores broken or invalid values", () => {
    const storage = memoryStorage();
    storage.setItem(TRAINING_COACH_SETTINGS_KEY, "not json");
    expect(loadTrainingCoachSettings(storage)).toEqual(DEFAULT_TRAINING_COACH_SETTINGS);
    storage.setItem(TRAINING_COACH_SETTINGS_KEY, JSON.stringify({ rotationMinutes: -5 }));
    expect(loadTrainingCoachSettings(storage)).toEqual(DEFAULT_TRAINING_COACH_SETTINGS);
    expect(() =>
      saveTrainingCoachSettings(storage, {
        ...DEFAULT_TRAINING_COACH_SETTINGS,
        rotationMinutes: 1.5,
      }),
    ).toThrow();
  });
});
