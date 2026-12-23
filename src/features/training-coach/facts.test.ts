// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { BREAK_TIPS, LEARNING_FACTS, ROUND_END_LINES, START_LINES, nextFact } from "./facts";
import { MODULE_TRAINING_GROUPS } from "./groups";

describe("learning facts", () => {
  it("each has a unique id, text and a source to look up", () => {
    const ids = LEARNING_FACTS.map((fact) => fact.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const fact of [...LEARNING_FACTS, ...BREAK_TIPS]) {
      expect(fact.text.length).toBeGreaterThan(10);
      expect(fact.source.length).toBeGreaterThan(10);
    }
  });

  it("only names modules that exist", () => {
    for (const fact of LEARNING_FACTS) {
      for (const moduleId of fact.modules ?? []) {
        expect(MODULE_TRAINING_GROUPS).toHaveProperty(moduleId);
      }
    }
  });

  it("makes no promises about results", () => {
    const allText = [...LEARNING_FACTS, ...BREAK_TIPS]
      .map((fact) => fact.text)
      .concat(START_LINES, ROUND_END_LINES)
      .join("\n");
    for (const promise of ["保证", "一定能", "肯定能", "就能学会", "左脑", "右脑"]) {
      expect(allText).not.toContain(promise);
    }
  });

  it("picks facts that fit the module and starts over when all were shown", () => {
    const first = nextFact("memory-palace", []);
    expect(first).not.toBeNull();
    const fitting = LEARNING_FACTS.filter(
      (fact) => !fact.modules || fact.modules.includes("memory-palace"),
    );
    expect(
      nextFact(
        "memory-palace",
        fitting.map((fact) => fact.id),
      ),
    ).toEqual(fitting[0]);
    expect(nextFact("arithmetic", [])?.modules ?? ["arithmetic"]).toContain("arithmetic");
  });
});
