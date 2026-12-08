/** Message of the error thrown when resolving the user takes too long (ADR 027). */
export const SESSION_TIMEOUT_MESSAGE = "User resolution timeout";

/** What to do after the current user could not be resolved. */
export interface SessionRefreshErrorHandling {
  /** Keep the last known user: the failure says nothing about the session (ADR 027). */
  keepUser: boolean;
  /** Report to Sentry: not a connection problem, so it is the platform's fault (ADR 033). */
  report: boolean;
}

/**
 * Returns the numeric `code` of an Appwrite error, matched by shape so this module does not
 * depend on the SDK.
 *
 * @param err - The error to inspect.
 * @returns The code, or `undefined` if `err` is not an Appwrite error.
 */
function appwriteCode(err: unknown): number | undefined {
  if (!(err instanceof Error)) return undefined;
  const { code } = err as { code?: unknown };
  return typeof code === "number" ? code : undefined;
}

/**
 * Decides how `UserContext` handles a failure to resolve the current user. A missing session is
 * not an error (the repository returns `null`), so anything that gets here is either a
 * connection problem, which is neither the user's fault nor ours, or worth reporting.
 *
 * @param err - The error thrown while resolving the user.
 * @param isNetworkError - Recognizes connection failures (from `@wishin/infrastructure`).
 * @returns Whether to keep the last known user and whether to report the error.
 */
export function classifySessionRefreshError(
  err: unknown,
  isNetworkError: (err: unknown) => boolean,
): SessionRefreshErrorHandling {
  const code = appwriteCode(err);
  const isConnectionProblem =
    isNetworkError(err) ||
    (err instanceof Error && err.message === SESSION_TIMEOUT_MESSAGE) ||
    (code !== undefined &&
      err instanceof Error &&
      /timeout|network/i.test(err.message));
  const isServerProblem = code !== undefined && (code === 429 || code >= 500);

  return {
    keepUser: isConnectionProblem || isServerProblem,
    report: !isConnectionProblem,
  };
}
