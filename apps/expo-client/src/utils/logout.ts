import { isExpectedAuthError } from "./auth-errors";
import { reportError } from "./observability";

/** What {@link logOutAndReconcile} needs from the auth repository and the user context. */
export interface LogoutDependencies {
  /** Ends the session on the server and forgets it locally. */
  logout: () => Promise<void>;
  /** Reloads the current user, so the UI matches the session that is left. */
  refetch: () => Promise<string | null>;
}

/**
 * Logs the user out and always refreshes the user afterwards.
 *
 * Even when the server call fails, the session stored for browsers without third-party cookies
 * is forgotten (ADR 035), so the user may already be signed out locally: refreshing keeps the UI
 * from showing a session that no longer works. Unexpected failures are reported (ADR 033); lost
 * connections are not.
 *
 * @param deps - The logout and refetch operations.
 * @returns `true` if the server confirmed the logout.
 */
export async function logOutAndReconcile({
  logout,
  refetch,
}: LogoutDependencies): Promise<boolean> {
  let loggedOut = false;
  try {
    await logout();
    loggedOut = true;
  } catch (error) {
    console.error("Logout failed:", error);
    if (!isExpectedAuthError(error)) {
      reportError(error, undefined, { flow: "logout" });
    }
  }

  try {
    await refetch();
  } catch (error) {
    console.error("Refreshing the user after logout failed:", error);
    reportError(error, undefined, { flow: "logout" });
  }

  return loggedOut;
}
