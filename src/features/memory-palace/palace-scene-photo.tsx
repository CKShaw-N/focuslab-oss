// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";
import Image from "next/image";
import type { MouseEvent } from "react";
import type { Palace } from "@/modules/memory-palace/palace";
import type { PalaceScene } from "@/modules/memory-palace/scenes";

type Place = Palace["places"][number];

export interface PalaceScenePhotoProps {
  readonly scene: PalaceScene;
  readonly places: readonly Pick<Place, "name" | "anchor">[];
  readonly activeIndex: number;
  /** edit: markers can be picked and the photo can be clicked; study/recall: read only. */
  readonly mode: "edit" | "study" | "recall" | "demo";
  /** Only in demo mode: how many markers to show (the tutorial reveals them step by step). */
  readonly visibleCount?: number;
  readonly onPlace?: (anchor: { x: number; y: number }) => void;
  readonly onSelect?: (index: number) => void;
}

function round(value: number) {
  return Math.round(Math.min(100, Math.max(0, value)) * 10) / 10;
}

export function PalaceScenePhoto({
  scene,
  places,
  activeIndex,
  mode,
  visibleCount,
  onPlace,
  onSelect,
}: PalaceScenePhotoProps) {
  const editing = mode === "edit";
  function place(event: MouseEvent<HTMLDivElement>) {
    if (!editing || !onPlace) return;
    const box = event.currentTarget.getBoundingClientRect();
    if (!box.width || !box.height) return;
    onPlace({
      x: round(((event.clientX - box.left) / box.width) * 100),
      y: round(((event.clientY - box.top) / box.height) * 100),
    });
  }
  return (
    <figure className="palace-scene" data-mode={mode}>
      <div
        className="palace-scene-frame"
        style={{ aspectRatio: `${scene.width} / ${scene.height}` }}
        onClick={place}
      >
        <Image
          src={scene.image}
          alt={scene.alt}
          width={scene.width}
          height={scene.height}
          sizes="(max-width: 66rem) 100vw, 64rem"
          draggable={false}
        />
        {places.map((p, i) => {
          if (!p.anchor || (visibleCount !== undefined && i >= visibleCount)) return null;
          const active = i === activeIndex;
          const style = { left: `${p.anchor.x}%`, top: `${p.anchor.y}%` };
          const label = `第 ${i + 1} 站：${p.name || "未命名地点"}`;
          return editing ? (
            <button
              key={i}
              type="button"
              className="palace-marker"
              data-active={active || undefined}
              style={style}
              aria-label={label}
              aria-pressed={active}
              onClick={(event) => {
                event.stopPropagation();
                onSelect?.(i);
              }}
            >
              {i + 1}
            </button>
          ) : (
            <span
              key={i}
              className="palace-marker"
              data-active={active || undefined}
              style={style}
              aria-hidden={!active}
              aria-label={active ? label : undefined}
              role={active ? "img" : undefined}
            >
              {i + 1}
            </span>
          );
        })}
      </div>
      <figcaption>
        照片：{scene.credit.author}，
        <a href={scene.credit.source} target="_blank" rel="noreferrer">
          {scene.credit.license} 来源
        </a>
      </figcaption>
    </figure>
  );
}
