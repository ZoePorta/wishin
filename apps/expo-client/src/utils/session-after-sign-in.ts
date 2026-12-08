/** Options for {@link refreshSessionAfterSignIn}, injectable for tests. */
export interface RefreshSessionOptions {
  /** How many times to try the refresh in total. */
  attempts?: number;
  /** Waits before the next attempt; defaults to a real timer. */
  wait?: (ms: number) => Promise<void>;
  /**
   * Whether this sign-in still applies. Checked before every retry, so a sign-in the user
   * walked away from (modal closed) stops reloading the shared user. The first load always
   * runs: the sign-in already happened, and the app must learn about the new session.
   */
  isCurrent?: () => boolean;
}

const DEFAULT_ATTEMPTS = 3;
/** Delay before each retry, growing with every attempt. */
const RETRY_DELAY_MS = 1000;

const sleep = (ms: number) =>
  new Promise<void>((resolve) => {
    setTimeout(resolve, ms);
  });

/**
 * Loads the user right after a successful sign-in, retrying only the load.
 *
 * Signing in already created the session; if loading the user then fails (a lost connection,
 * a 503), the app is left with an indeterminate session and anything waiting for the user,
 * such as a purchase started before signing in, never runs. Retrying the load, never the
 * sign-in, recovers from short outages.
 *
 * @param refetch - Reloads the current user; resolves to its ID, or `null` if it failed.
 * @param options - Number of attempts, how to wait between them, and whether it still applies.
 * @returns The user ID, or `null` if every attempt failed or the sign-in stopped being current.
 */
export async function refreshSessionAfterSignIn(
  refetch: () => Promise<string | null>,
  {
    attempts = DEFAULT_ATTEMPTS,
    wait = sleep,
    isCurrent = () => true,
  }: RefreshSessionOptions = {},
): Promise<string | null> {
  for (let attempt = 1; attempt <= attempts; attempt++) {
    if (attempt > 1) {
      if (!isCurrent()) return null;
      await wait(RETRY_DELAY_MS * (attempt - 1));
      if (!isCurrent()) return null;
    }
    try {
      const userId = await refetch();
      if (userId) return userId;
    } catch (error) {
      // UserContext reports its own failures; here a throw is just a failed attempt.
      console.error("Loading the user after sign-in failed:", error);
    }
  }
  return null;
}
