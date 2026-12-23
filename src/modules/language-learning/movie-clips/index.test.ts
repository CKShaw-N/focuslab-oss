// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import manifest from "./clips.json";
import {
  choicesFor,
  clipMedia,
  listeningAnswerMatches,
  movieClips,
  movieManifestSchema,
  movieSourceFor,
  pickRound,
} from "./index";

describe("movie clip manifest", () => {
  it("has a first batch of short, credited clips from allowed sources", () => {
    expect(movieClips.length).toBeGreaterThanOrEqual(10);
    expect(movieClips.length).toBeLessThanOrEqual(20);
    for (const clip of movieClips) {
      const source = movieSourceFor(clip);
      expect(source.author).not.toBe("");
      expect(source.licenceUrl).toMatch(/^https:\/\/creativecommons\.org\//u);
      expect(clip.end - clip.start).toBeLessThanOrEqual(6);
    }
  });

  it("rejects a source whose licence forbids commercial use", () => {
    const bad = structuredClone(manifest);
    bad.sources[0]!.licence = "CC BY-NC 3.0";
    expect(movieManifestSchema.safeParse(bad).success).toBe(false);
  });

  it("rejects clips that point at unknown films or run long", () => {
    const unknown = structuredClone(manifest);
    unknown.clips[0]!.sourceId = "missing";
    expect(movieManifestSchema.safeParse(unknown).success).toBe(false);
    const long = structuredClone(manifest);
    long.clips[0]!.end = long.clips[0]!.start + 30;
    expect(movieManifestSchema.safeParse(long).success).toBe(false);
  });
});

describe("clip playback and answers", () => {
  it("streams the line's time range from Commons when no cut file exists", () => {
    const [media] = clipMedia(movieClips[0]);
    expect(media.src).toMatch(/^https:\/\/upload\.wikimedia\.org\/.+#t=\d/u);
    expect(media.end).toBeGreaterThan(media.start);
  });

  it("prefers a cut file and falls back to the stream", () => {
    const media = clipMedia({ ...movieClips[0], file: "/media/movie-clips/a.mp4" });
    expect(media).toHaveLength(2);
    expect(media[0]).toMatchObject({ src: "/media/movie-clips/a.mp4", start: 0 });
  });

  it("ignores case, punctuation and apostrophes in typed answers", () => {
    const clip = movieClips.find((entry) => entry.transcript === "Good night, Scales.")!;
    expect(listeningAnswerMatches("good night scales", clip)).toBe(true);
    const sorry = movieClips.find((entry) => entry.transcript === "I'm sorry.")!;
    expect(listeningAnswerMatches("Im sorry", sorry)).toBe(true);
    expect(listeningAnswerMatches("I’m sorry!", sorry)).toBe(true);
    expect(listeningAnswerMatches("sorry", sorry)).toBe(false);
    expect(listeningAnswerMatches("  ", sorry)).toBe(false);
  });

  it("builds rounds and three distinct choices that include the right line", () => {
    const round = pickRound(8);
    expect(new Set(round).size).toBe(8);
    const choices = choicesFor(3);
    expect(choices).toHaveLength(3);
    expect(new Set(choices).size).toBe(3);
    expect(choices).toContain(movieClips[3]?.transcript);
  });
});
