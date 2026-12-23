// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

/**
 * Collect and cut film clips for listening practice, only from openly licensed films.
 *
 *   npm run clips:check
 *     Re-reads every film in clips.json from the Wikimedia Commons API and fails if its
 *     licence is no longer on the allow-list (public domain, CC0, CC BY, CC BY-SA).
 *
 *   npm run clips:candidates -- "File:Some film.webm"
 *     Checks one Commons video's licence and, if it is allowed, prints its English caption
 *     lines with times as JSON, ready to pick from. Refused files print the reason only.
 *
 *   npm run clips:cut
 *     Downloads each film's small Commons transcode once (into .cache/movie-clips/), checks
 *     the licence again, and cuts every clip to public/media/movie-clips/<id>.mp4
 *     (H.264 + AAC, 360p, plays on every browser including iPhone). It then records the
 *     file in clips.json so the app plays the local file first. Needs ffmpeg.
 *
 * Only the Commons API and upload.wikimedia.org are used, one request at a time with a
 * pause between them, as Wikimedia's API etiquette asks. Set MOVIE_CLIPS_CONTACT to an
 * email or URL to add it to the User-Agent header, which Wikimedia recommends.
 */
import { spawn } from "node:child_process";
import { createWriteStream, existsSync } from "node:fs";
import { mkdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";

import {
  classifyCommonsLicence,
  type LicenceVerdict,
} from "../src/modules/language-learning/movie-clips/licence-policy";

const API = "https://commons.wikimedia.org/w/api.php";
const ROOT = process.cwd();
const MANIFEST = path.join(ROOT, "src/modules/language-learning/movie-clips/clips.json");
const CACHE = path.join(ROOT, ".cache/movie-clips");
const OUTPUT = path.join(ROOT, "public/media/movie-clips");
const PAUSE_MS = 1000;
const contact = process.env.MOVIE_CLIPS_CONTACT?.trim();
const USER_AGENT = `FocusLab-movie-clips/1.0${contact ? ` (${contact})` : ""}`;

interface Manifest {
  sources: Array<{
    id: string;
    title: string;
    commonsFile: string;
    licence: string;
    streamUrl: string;
    transcodeKey: string;
    licenceCheckedAt: string;
  }>;
  clips: Array<{ id: string; sourceId: string; start: number; end: number; file?: string }>;
}

interface CommonsVideo {
  title: string;
  verdict: LicenceVerdict;
  licenceShortName: string;
  artist: string;
  pageUrl: string;
  derivatives: Array<{ src: string; transcodekey?: string; height?: number }>;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function stripHtml(value: string | undefined): string {
  return (value ?? "")
    .replace(/<[^>]*>/gu, "")
    .replace(/\s+/gu, " ")
    .trim();
}

async function api(params: Record<string, string>): Promise<Response> {
  const url = new URL(API);
  for (const [key, value] of Object.entries({ format: "json", maxlag: "5", ...params }))
    url.searchParams.set(key, value);
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  await sleep(PAUSE_MS);
  if (!response.ok) throw new Error(`Commons API ${response.status} for ${params.titles ?? ""}`);
  return response;
}

async function readVideo(fileTitle: string): Promise<CommonsVideo> {
  const response = await api({
    action: "query",
    prop: "videoinfo",
    viprop: "url|extmetadata|derivatives",
    titles: fileTitle,
  });
  const body = (await response.json()) as {
    query?: { pages?: Record<string, { title: string; missing?: string; videoinfo?: unknown[] }> };
  };
  const page = Object.values(body.query?.pages ?? {})[0];
  const info = page?.videoinfo?.[0] as
    | {
        descriptionurl: string;
        extmetadata?: Record<string, { value?: string }>;
        derivatives?: CommonsVideo["derivatives"];
      }
    | undefined;
  if (!page || page.missing !== undefined || !info) throw new Error(`${fileTitle} not found`);
  const meta = info.extmetadata ?? {};
  const verdict = classifyCommonsLicence({
    license: meta.License?.value,
    licenseShortName: meta.LicenseShortName?.value,
    restrictions: meta.Restrictions?.value,
    categories: meta.Categories?.value,
  });
  return {
    title: page.title,
    verdict,
    licenceShortName: meta.LicenseShortName?.value ?? "",
    artist: stripHtml(meta.Artist?.value),
    pageUrl: info.descriptionurl,
    derivatives: info.derivatives ?? [],
  };
}

async function readCaptions(fileTitle: string) {
  const response = await api({
    action: "timedtext",
    title: fileTitle,
    lang: "en",
    trackformat: "srt",
  });
  const text = await response.text();
  const time = (value: string) => {
    const [h, m, rest] = value.split(":");
    return Number(h) * 3600 + Number(m) * 60 + Number((rest ?? "0").replace(",", "."));
  };
  return text
    .split(/\r?\n\r?\n/u)
    .map((block) => block.trim().split(/\r?\n/u))
    .flatMap((lines) => {
      const timing = lines.find((line) => line.includes("-->"));
      if (!timing) return [];
      const [from, to] = timing.split("-->").map((part) => part.trim());
      const words = lines
        .slice(lines.indexOf(timing) + 1)
        .join(" ")
        .trim();
      return from && to && words ? [{ start: time(from), end: time(to), text: words }] : [];
    });
}

async function readManifest(): Promise<Manifest> {
  return JSON.parse(await readFile(MANIFEST, "utf8")) as Manifest;
}

async function check(): Promise<Map<string, CommonsVideo>> {
  const manifest = await readManifest();
  const results = new Map<string, CommonsVideo>();
  let failed = false;
  for (const source of manifest.sources) {
    const video = await readVideo(source.commonsFile);
    results.set(source.id, video);
    if (!video.verdict.allowed) {
      failed = true;
      console.error(`✗ ${source.title}: ${video.verdict.reason}`);
    } else if (video.licenceShortName !== source.licence) {
      failed = true;
      console.error(
        `✗ ${source.title}: Commons now says ${video.licenceShortName}, clips.json says ${source.licence}`,
      );
    } else console.log(`✓ ${source.title}: ${video.licenceShortName} (${video.pageUrl})`);
  }
  if (failed) throw new Error("licence check failed; nothing was changed");
  return results;
}

async function candidates(fileTitle: string | undefined) {
  if (!fileTitle?.startsWith("File:"))
    throw new Error('Give a Commons file title, e.g. "File:Sintel movie 4K.webm"');
  const video = await readVideo(fileTitle);
  if (!video.verdict.allowed) {
    console.log(
      JSON.stringify({ file: video.title, allowed: false, reason: video.verdict.reason }),
    );
    return;
  }
  const lines = await readCaptions(video.title);
  console.log(
    JSON.stringify(
      {
        file: video.title,
        pageUrl: video.pageUrl,
        licence: video.licenceShortName,
        shareAlike: video.verdict.shareAlike,
        author: video.artist,
        transcodes: video.derivatives.map((entry) => entry.src),
        note: "Pick short, clearly spoken, child-appropriate lines. Watch each one before adding it.",
        lines,
      },
      null,
      2,
    ),
  );
}

function run(command: string, args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "ignore", "inherit"] });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0 ? resolve() : reject(new Error(`${command} exited ${code}`)),
    );
  });
}

async function download(url: string, target: string) {
  if (existsSync(target)) return;
  const host = new URL(url).hostname;
  if (host !== "upload.wikimedia.org") throw new Error(`refusing to download from ${host}`);
  console.log(`Downloading ${url}`);
  const response = await fetch(url, { headers: { "User-Agent": USER_AGENT } });
  if (!response.ok || !response.body) throw new Error(`download failed: ${response.status}`);
  const partial = `${target}.part`;
  await pipeline(Readable.fromWeb(response.body as never), createWriteStream(partial));
  await rename(partial, target);
  await sleep(PAUSE_MS);
}

async function cut() {
  const videos = await check();
  const manifest = await readManifest();
  await mkdir(CACHE, { recursive: true });
  await mkdir(OUTPUT, { recursive: true });
  for (const source of manifest.sources) {
    const video = videos.get(source.id);
    // Use the transcode Commons lists right now, so a stale URL in clips.json can't slip in.
    const transcode = video?.derivatives.find(
      (entry) => entry.transcodekey === source.transcodeKey,
    );
    const url = transcode?.src ?? source.streamUrl;
    const local = path.join(CACHE, `${source.id}.webm`);
    await download(url, local);
    for (const clip of manifest.clips.filter((entry) => entry.sourceId === source.id)) {
      const output = path.join(OUTPUT, `${clip.id}.mp4`);
      await rm(output, { force: true });
      await run("ffmpeg", [
        "-hide_banner",
        "-loglevel",
        "error",
        "-ss",
        String(clip.start),
        "-i",
        local,
        "-t",
        String(Number((clip.end - clip.start).toFixed(3))),
        "-vf",
        "scale=-2:360",
        "-c:v",
        "libx264",
        "-profile:v",
        "main",
        "-crf",
        "28",
        "-preset",
        "slow",
        "-c:a",
        "aac",
        "-b:a",
        "96k",
        "-movflags",
        "+faststart",
        "-map_metadata",
        "-1",
        output,
      ]);
      clip.file = `/media/movie-clips/${clip.id}.mp4`;
      console.log(`✓ ${clip.id}`);
    }
    source.licenceCheckedAt = new Date().toISOString().slice(0, 10);
  }
  await writeFile(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
  console.log(
    `Clips written to ${path.relative(ROOT, OUTPUT)}; run "npm run format" before committing.`,
  );
}

async function main() {
  const [command, argument] = process.argv.slice(2);
  if (command === "check") await check();
  else if (command === "candidates") await candidates(argument);
  else if (command === "cut") await cut();
  else throw new Error("Usage: movie-clips.ts check | candidates <File:...> | cut");
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
});
