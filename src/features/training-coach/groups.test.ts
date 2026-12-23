// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { initialModuleManifests } from "@/modules";

import {
  MODULE_TRAINING_GROUPS,
  TRAINING_GROUP_LABELS,
  otherTrainingGroup,
  trainingGroupLabel,
  trainingGroupOf,
} from "./groups";

describe("training groups", () => {
  it("puts every installed training module in one of the two groups", () => {
    for (const manifest of initialModuleManifests) {
      expect(trainingGroupOf(manifest.id)).not.toBeNull();
    }
    const groups = Object.values(MODULE_TRAINING_GROUPS);
    expect(groups.filter((group) => group === "left").length).toBeGreaterThan(0);
    expect(groups.filter((group) => group === "right").length).toBeGreaterThan(0);
  });

  it("uses the configured names", () => {
    expect(TRAINING_GROUP_LABELS).toEqual({ left: "左脑训练", right: "右脑训练" });
    expect(trainingGroupLabel("arithmetic")).toBe("左脑训练");
    expect(trainingGroupLabel("schulte-grid")).toBe("右脑训练");
    expect(trainingGroupLabel("unknown")).toBeNull();
    expect(otherTrainingGroup("left")).toBe("right");
  });
});
