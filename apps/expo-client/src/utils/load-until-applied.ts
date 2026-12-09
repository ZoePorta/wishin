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

/**
 * The user ID of a load, only if it reached the shared state.
 *
 * A superseded load's ID is not a ready session: the newer load may still fail and leave the
 * session indeterminate. Returning `null` lets callers that wait for the session (sign-in
 * before a purchase) retry instead of acting on state that isn't there.
 *
 * @param result - The load's result.
 * @returns The ID if the load was applied, otherwise `null`.
 */
export function appliedUserId({ id, applied }: UserLoadResult): string | null {
  return applied ? id : null;
}
