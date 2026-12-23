// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

import { createDemoPalace, findPalaceProblem, palaceSchema, parsePalaceReply } from "./palace";
import { demoPalaceContent, palaceScenes, SCENE_IDS } from "./scenes";

describe("memory palace room photos", () => {
  it("ships every photo with anchors inside the picture and a CC0 source", () => {
    expect(palaceScenes.map((scene) => scene.id)).toEqual([...SCENE_IDS]);
    for (const scene of palaceScenes) {
      expect(existsSync(join(process.cwd(), "public", scene.image))).toBe(true);
      expect(scene.credit.license).toBe("CC0 1.0");
      expect(scene.credit.source).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
      expect(scene.anchors.length).toBeGreaterThanOrEqual(2);
      expect(scene.anchors.length).toBeLessThanOrEqual(12);
      expect(new Set(scene.anchors.map((a) => a.name)).size).toBe(scene.anchors.length);
      for (const anchor of scene.anchors) {
        expect(anchor.x).toBeGreaterThanOrEqual(0);
        expect(anchor.x).toBeLessThanOrEqual(100);
        expect(anchor.y).toBeGreaterThanOrEqual(0);
        expect(anchor.y).toBeLessThanOrEqual(100);
      }
    }
  });

  it("builds a valid demo palace with one anchor per item", () => {
    const demo = createDemoPalace();
    expect(demo.places).toHaveLength(demoPalaceContent.places.length);
    expect(demo.places[0]).toMatchObject({
      name: "沙发",
      content: "苹果",
      anchor: { x: 28, y: 64 },
    });
    expect(findPalaceProblem(demo)).toBeNull();
  });

  it("keeps older palaces without photos valid and rejects unknown photos", () => {
    const base = {
      id: "4f91a3bb-e4c4-44e9-8f96-88ca42b357de",
      revision: 1,
      title: "房间",
      places: [
        { name: "门口", content: "苹果", association: "" },
        { name: "窗边", content: "书", association: "" },
      ],
    };
    expect(palaceSchema.safeParse(base).success).toBe(true);
    expect(palaceSchema.safeParse({ ...base, sceneId: "garage" }).success).toBe(false);
    const outside = { ...base.places[0], anchor: { x: 120, y: 10 } };
    expect(palaceSchema.safeParse({ ...base, places: [outside, base.places[1]] }).success).toBe(
      false,
    );
  });

  it("names the first place that still needs a name or content", () => {
    const places = [
      { name: "门口", content: "苹果", association: "" },
      { name: "书桌", content: " ", association: "" },
      { name: "", content: "月亮", association: "" },
    ];
    expect(findPalaceProblem({ title: "房间", places })).toEqual({
      placeIndex: 1,
      message: "第 2 站「书桌」还没有填写记忆内容。",
    });
    expect(findPalaceProblem({ title: "房间", places: [places[0]!, places[2]!] })).toEqual({
      placeIndex: 1,
      message: "第 2 站还没有地点名称。",
    });
    expect(findPalaceProblem({ title: " ", places })).toEqual({ message: "请先给宫殿起个名字。" });
  });

  it("does not accept photo anchors from AI replies", () => {
    const reply = {
      kind: "memory-palace",
      title: "房间",
      places: [
        { name: "门口", content: "苹果", association: "", anchor: { x: 1, y: 1 } },
        { name: "窗边", content: "书", association: "" },
      ],
    };
    expect(() => parsePalaceReply(JSON.stringify(reply))).toThrow();
  });
});
