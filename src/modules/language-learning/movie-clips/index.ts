// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

import manifest from "./clips.json";
import { classifyCommonsLicence } from "./licence-policy";

/**
 * Short film lines for listening practice. Every clip comes from a film whose licence
 * allows commercial use and cutting (see licence-policy.ts), and the credit travels with
 * the clip wherever it is shown.
 *
 * A clip plays from `file` (a short MP4 cut by `npm run clips:cut`) when that exists, and
 * otherwise straight from the film's Wikimedia Commons transcode between `start` and
 * `end`, so the exercise works before anyone has cut files.
 */

const httpsUrl = z.url({ protocol: /^https$/u });

export const movieSourceSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]{1,40}$/u),
    title: z.string().min(1).max(80),
    year: z.number().int().min(1878).max(2100),
    author: z.string().min(1).max(160),
    attribution: z.string().min(1).max(200),
    licence: z.string().min(1).max(40),
    licenceUrl: httpsUrl,
    commonsFile: z.string().startsWith("File:"),
    pageUrl: httpsUrl.refine((url) => url.startsWith("https://commons.wikimedia.org/wiki/File:")),
    streamUrl: httpsUrl.refine((url) => url.startsWith("https://upload.wikimedia.org/")),
    transcodeKey: z.string().min(1).max(40),
    licenceCheckedAt: z.iso.date(),
    contentNote: z.string().max(200).optional(),
  })
  .strict()
  .refine((source) => classifyCommonsLicence({ licenseShortName: source.licence }).allowed, {
    message: "licence is not on the allow-list",
  });

export const movieClipSchema = z
  .object({
    id: z.string().regex(/^[a-z0-9-]{1,60}$/u),
    sourceId: z.string(),
    start: z.number().min(0),
    end: z.number().positive(),
    transcript: z.string().min(1).max(120),
    answers: z.array(z.string().min(1).max(120)).max(5).optional(),
    meaning: z.string().min(1).max(80),
    level: z.enum(["easy", "medium", "hard"]),
    file: z
      .string()
      .regex(/^\/media\/movie-clips\/[a-z0-9-]+\.mp4$/u)
      .optional(),
  })
  .strict()
  .refine((clip) => clip.end > clip.start && clip.end - clip.start <= 6, {
    message: "a clip must be a short line (at most 6 seconds)",
  });

export const movieManifestSchema = z
  .object({ sources: z.array(movieSourceSchema).min(1), clips: z.array(movieClipSchema).min(1) })
  .strict()
  .superRefine((value, context) => {
    const sourceIds = new Set(value.sources.map((source) => source.id));
    const clipIds = new Set<string>();
    for (const clip of value.clips) {
      if (!sourceIds.has(clip.sourceId))
        context.addIssue({ code: "custom", message: `unknown source ${clip.sourceId}` });
      if (clipIds.has(clip.id))
        context.addIssue({ code: "custom", message: `duplicate ${clip.id}` });
      clipIds.add(clip.id);
    }
  });

export type MovieSource = z.infer<typeof movieSourceSchema>;
export type MovieClip = z.infer<typeof movieClipSchema>;

const parsed = movieManifestSchema.parse(manifest);
export const movieSources: readonly MovieSource[] = parsed.sources;
const [firstClip, ...otherClips] = parsed.clips;
if (!firstClip) throw new Error("movie clip manifest is empty");
export const movieClips: readonly [MovieClip, ...MovieClip[]] = [firstClip, ...otherClips];
export const MOVIE_LESSON_ID = "movie-listening";
export const MOVIE_LESSON_TITLE = "电影片段听力";
export const MOVIE_ROUND_SIZE = 8;

export function movieSourceFor(clip: MovieClip): MovieSource {
  const source = movieSources.find((entry) => entry.id === clip.sourceId);
  if (!source) throw new Error(`unknown source ${clip.sourceId}`);
  return source;
}

export interface ClipMedia {
  readonly src: string;
  readonly type: string;
  /** Seconds into `src` where the line starts and ends. */
  readonly start: number;
  readonly end: number;
}

/** Where a clip can be played from, best first. */
export function clipMedia(clip: MovieClip): readonly [ClipMedia, ...ClipMedia[]] {
  const source = movieSourceFor(clip);
  const remote: ClipMedia = {
    src: `${source.streamUrl}#t=${clip.start},${clip.end}`,
    type: "video/webm",
    start: clip.start,
    end: clip.end,
  };
  if (!clip.file) return [remote];
  return [{ src: clip.file, type: "video/mp4", start: 0, end: clip.end - clip.start }, remote];
}

/** Typed answers ignore case, punctuation and apostrophes ("im sorry" counts). */
export function normalizeListening(value: string): string {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

export function listeningAnswerMatches(value: string, clip: MovieClip): boolean {
  const typed = normalizeListening(value);
  if (!typed) return false;
  return [clip.transcript, ...(clip.answers ?? [])].some(
    (answer) => normalizeListening(answer) === typed,
  );
}

function shuffle<T>(items: readonly T[], random: () => number): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    const held = out[i] as T;
    out[i] = out[j] as T;
    out[j] = held;
  }
  return out;
}

/** Pick `count` different clip indexes at random, or all of them when there are fewer. */
export function pickRound(count = MOVIE_ROUND_SIZE, random: () => number = Math.random): number[] {
  return shuffle(
    movieClips.map((_, index) => index),
    random,
  ).slice(0, Math.min(count, movieClips.length));
}

/** Three choices for one clip: its own line and two other lines, in random order. */
export function choicesFor(clipIndex: number, random: () => number = Math.random): string[] {
  const own = movieClips[clipIndex] ?? movieClips[0];
  const others = shuffle(
    movieClips.filter((clip) => clip.transcript !== own.transcript).map((clip) => clip.transcript),
    random,
  );
  return shuffle([own.transcript, ...others.slice(0, 2)], random);
}
