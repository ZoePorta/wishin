/** Result of loading the user: what was found, and whether it reached the shared state. */
export interface UserLoadResult {
  /** The user ID found, or `null` if there is none or loading failed. */
  id: string | null;
  /** Whether this load updated the state; `false` if a newer load superseded it. */
  applied: boolean;
}

const DEFAULT_ATTEMPTS = 3;

/**
 * Loads the user until a load updates the shared state, and returns what that load found.
 *
 * A superseded load finds an ID but doesn't apply it (a newer load owns the state). Callers
 * that need the state to hold the user, such as guest sign-in before a purchase, must not
 * treat that ID as done. Loading again makes this call the newest one, so it is applied.
 *
 * @param load - Loads the user and reports whether the result was applied.
 * @param attempts - How many loads to try in total.
 * @returns The ID of the applied load, or `null` if it found none or no load was applied.
 */
export async function loadUntilApplied(
  load: () => Promise<UserLoadResult>,
  attempts: number = DEFAULT_ATTEMPTS,
): Promise<string | null> {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    const { id, applied } = await load();
    if (applied) return id;
  }
  return null;
}
