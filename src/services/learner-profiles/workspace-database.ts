import { learnerStorageKey, type ProfileRegistry } from "@/modules/learner-profiles/profiles";

export type WorkspaceScope = { readonly registry: ProfileRegistry; readonly id: string };
export function workspaceDatabase(module: "notebook" | "pomodoro", scope?: WorkspaceScope) {
  return scope === undefined
    ? `focuslab.${module}`
    : learnerStorageKey(scope.registry, scope.id, module);
}
