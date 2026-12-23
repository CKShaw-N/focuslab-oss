// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { learnerStorageKey, type ProfileRegistry } from "@/modules/learner-profiles/profiles";
import { LANGUAGE_STORAGE_KEY } from "@/modules/language-learning/learning";
import { CUSTOM_LESSONS_KEY } from "@/modules/language-learning/custom-lessons";
import { PALACE_KEY } from "@/modules/memory-palace/palace";

type Store = Pick<Storage, "getItem" | "setItem">;
type Scope = { readonly registry: ProfileRegistry; readonly id: string };

// The existing domain functions accept a storage port. Map only their known keys,
// so backup, merge and AI import share exactly the same immutable learner scope.
function mappedStore(storage: Store, keys: ReadonlyMap<string, string>): Store {
  function resolve(key: string) {
    const target = keys.get(key);
    if (!target) throw new Error("该存储不允许访问其他模块的数据");
    return target;
  }
  return Object.freeze({
    getItem: (key: string) => storage.getItem(resolve(key)),
    setItem: (key: string, value: string) => storage.setItem(resolve(key), value),
  });
}

export function createLearnerLanguageStore(storage: Store, scope: Scope): Store {
  const base = learnerStorageKey(scope.registry, scope.id, "language-learning");
  return mappedStore(
    storage,
    new Map([
      [LANGUAGE_STORAGE_KEY, base],
      [CUSTOM_LESSONS_KEY, `${base}.courses`],
    ]),
  );
}

export function createLearnerPalaceStore(storage: Store, scope: Scope): Store {
  return mappedStore(
    storage,
    new Map([[PALACE_KEY, learnerStorageKey(scope.registry, scope.id, "memory-palace")]]),
  );
}
