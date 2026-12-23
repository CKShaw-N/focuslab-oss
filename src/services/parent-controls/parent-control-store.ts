// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import {
  createDefaultParentControlSnapshot,
  parentControlSnapshotSchema,
  type ParentControlSnapshot,
} from "@/permissions";

export interface ParentControlStore {
  load(): Promise<ParentControlSnapshot>;
  save(input: unknown): Promise<ParentControlSnapshot>;
}

export class MemoryParentControlStore implements ParentControlStore {
  #snapshot: ParentControlSnapshot;

  constructor(seed: unknown = createDefaultParentControlSnapshot()) {
    this.#snapshot = parentControlSnapshotSchema.parse(seed);
  }

  async load(): Promise<ParentControlSnapshot> {
    return parentControlSnapshotSchema.parse(structuredClone(this.#snapshot));
  }

  async save(input: unknown): Promise<ParentControlSnapshot> {
    this.#snapshot = parentControlSnapshotSchema.parse(input);
    return this.load();
  }
}

interface FocusLabServerGlobals {
  focusLabParentControlStore?: ParentControlStore;
}

const focusLabServerGlobals = globalThis as typeof globalThis & FocusLabServerGlobals;

export function getServerParentControlStore(): ParentControlStore {
  focusLabServerGlobals.focusLabParentControlStore ??= new MemoryParentControlStore();
  return focusLabServerGlobals.focusLabParentControlStore;
}
