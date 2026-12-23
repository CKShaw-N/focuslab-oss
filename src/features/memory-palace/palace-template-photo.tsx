// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import Image from "next/image";

import { findScene, type SceneId } from "@/modules/memory-palace/scenes";

export interface PalaceTemplatePhotoProps {
  readonly sceneId: SceneId;
}

/** A preview of a photo template with its numbered stations. */
export function PalaceTemplatePhoto({ sceneId }: PalaceTemplatePhotoProps) {
  const scene = findScene(sceneId);
  if (!scene) return null;
  return (
    <div aria-hidden="true" className="palace-template-photo">
      <Image
        alt=""
        height={scene.height}
        sizes="(max-width: 48rem) 100vw, 22rem"
        src={scene.image}
        width={scene.width}
      />
      {scene.anchors.map((anchor, index) => (
        <span
          aria-hidden="true"
          className="palace-template-photo__pin"
          key={anchor.name}
          style={{ left: `${anchor.x}%`, top: `${anchor.y}%` }}
        >
          {index + 1}
        </span>
      ))}
    </div>
  );
}
