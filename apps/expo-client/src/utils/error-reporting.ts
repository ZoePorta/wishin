import { reportError } from "./observability";

/**
 * Centralized error reporting utility.
 * Decouples the UI layer from the error tracking implementation (Sentry, see ADR 033).
 */
export const ErrorReporting = {
  /**
   * Reports an error to Sentry and logs it to the console.
   *
   * @param {Error} error - The caught error object.
   * @param {Record<string, unknown>} [extra] - Additional context data for the error.
   * @returns {string} The Sentry event ID, usable as a reference code for the user.
   */
  report(error: Error, extra?: Record<string, unknown>): string {
    console.error("[ErrorReporting]", error, extra);
    return reportError(error, extra);
  },
};
