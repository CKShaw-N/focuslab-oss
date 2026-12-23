// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { initialModuleManifests } from "@/modules/catalog";

/** Query parameter that carries today's list from the home page into each training. */
export const TODAY_PARAM = "today";

const knownIds = new Set<string>(initialModuleManifests.map((manifest) => manifest.id));

export function todayHref(moduleId: string, sequence: readonly string[]): string {
  const ids = sequence.filter((id) => knownIds.has(id));
  return ids.length > 1
    ? `/child/modules/${moduleId}?${TODAY_PARAM}=${ids.join(",")}`
    : `/child/modules/${moduleId}`;
}

export interface NextInToday {
  readonly moduleId: string;
  readonly name: string;
  readonly href: string;
  /** 1-based position of the next item, and the list length. */
  readonly position: number;
  readonly total: number;
}

/**
 * The training after the current one in today's list, or null when the child did not come
 * from the list or this was the last one.
 */
export function nextInToday(pathname: string, search: string): NextInToday | null {
  const current = /^\/child\/modules\/([^/?#]+)/.exec(pathname)?.[1];
  const raw = new URLSearchParams(search).get(TODAY_PARAM);
  if (!current || !raw) return null;
  const sequence = raw.split(",").filter((id) => knownIds.has(id));
  const index = sequence.indexOf(current);
  if (index < 0 || index === sequence.length - 1) return null;
  const moduleId = sequence[index + 1]!;
  const name = initialModuleManifests.find((manifest) => manifest.id === moduleId)?.name ?? "";
  return {
    moduleId,
    name,
    href: todayHref(moduleId, sequence),
    position: index + 2,
    total: sequence.length,
  };
}

/** True when the child came from today's list and this training is the last on it. */
export function isLastInToday(pathname: string, search: string): boolean {
  const current = /^\/child\/modules\/([^/?#]+)/.exec(pathname)?.[1];
  const raw = new URLSearchParams(search).get(TODAY_PARAM);
  if (!current || !raw) return false;
  const sequence = raw.split(",").filter((id) => knownIds.has(id));
  return sequence.length > 1 && sequence.at(-1) === current;
}
