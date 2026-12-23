// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

// Regenerates the PNG app icons from the SVG sources. Run: node scripts/generate-app-icons.mjs
import { mkdir } from "node:fs/promises";

import sharp from "sharp";

const root = new URL("../", import.meta.url);
const asset = (name) => new URL(`scripts/assets/${name}`, root).pathname;
const out = (name) => new URL(name, root).pathname;

await mkdir(out("public/icons"), { recursive: true });
const jobs = [
  ["app-icon-full.svg", "public/icons/icon-192.png", 192],
  ["app-icon-full.svg", "public/icons/icon-512.png", 512],
  ["app-icon-maskable.svg", "public/icons/icon-maskable-512.png", 512],
  ["app-icon-full.svg", "src/app/apple-icon.png", 180],
];
for (const [source, target, size] of jobs) {
  await sharp(asset(source), { density: 384 }).resize(size, size).png().toFile(out(target));
  console.log(`${target} (${size}px)`);
}
