/** Availability of training implementations, independent of guardian permissions. */
export function isModuleInDevelopment(moduleId: string): boolean {
  return ![
    "schulte-grid",
    "language-learning",
    "memory-palace",
    "flashcards",
    "number-memory",
    "arithmetic",
  ].includes(moduleId);
}
