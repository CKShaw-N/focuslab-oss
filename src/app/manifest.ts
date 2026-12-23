// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { MetadataRoute } from "next";

/** Lets iPad, Android and desktop browsers add FocusLab to the home screen as a full-screen app. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/child",
    name: "专注成长 FocusLab",
    short_name: "专注成长",
    description: "给 6–10 岁孩子的专注力、记忆与学习小训练。",
    lang: "zh-CN",
    start_url: "/child",
    scope: "/",
    display: "standalone",
    orientation: "any",
    background_color: "#090a08",
    theme_color: "#090a08",
    categories: ["education", "kids"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      {
        src: "/icons/icon-maskable-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
