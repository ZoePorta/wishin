/** Tells whether an async operation's result still matters. */
export interface OperationTracker {
  /**
   * Starts an operation, making any earlier one stale.
   *
   * @returns A check that is `true` while this is still the latest operation.
   */
  start(): () => boolean;
  /** Makes every running operation stale (e.g. when the screen it updates closes). */
  invalidate(): void;
}

/**
 * Creates a tracker that lets async work ignore its result once it no longer applies, such as
 * a sign-in retry that finishes after its modal was closed and reopened.
 *
 * @returns A new tracker with no running operation.
 */
export function createOperationTracker(): OperationTracker {
  let current = 0;
  return {
    start() {
      const id = ++current;
      return () => id === current;
    },
    invalidate() {
      current++;
    },
  };
}
