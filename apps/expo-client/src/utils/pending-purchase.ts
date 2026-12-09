/**
 * A purchase the visitor asked for before signing in, kept across the Google sign-in redirect.
 *
 * On web, Google sign-in leaves the app and comes back to `/`, so the wishlist screen and its
 * state are gone. The item card saves the purchase here right before leaving; `/` sends the
 * user back to that wishlist and the wishlist screen completes the purchase.
 *
 * Email sign-in and native Google sign-in never leave the screen, so they don't use this.
 */
export interface PendingPurchase {
  /** The wishlist to return to. */
  wishlistId: string;
  /** The item to mark as purchased once signed in. */
  itemId: string;
}

/** The subset of `Storage` used here, injectable for tests. */
export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** How long a saved purchase stays valid: enough for a sign-in, short enough to never surprise. */
export const PENDING_PURCHASE_TTL_MS = 15 * 60 * 1000;

const STORAGE_KEY = "wishin.pendingPurchase";

/** Appwrite document ids: keeps a tampered value from building another route. */
const ID_PATTERN = /^[A-Za-z0-9._-]{1,64}$/;
const isValidId = (value: unknown): value is string =>
  typeof value === "string" && ID_PATTERN.test(value) && !value.includes("..");

/**
 * Returns the browser's `sessionStorage`, or `undefined` outside a browser or when it is blocked.
 *
 * @returns The session storage, or `undefined` if it is not available.
 */
export function getSessionStorage(): KeyValueStorage | undefined {
  try {
    return typeof window !== "undefined" ? window.sessionStorage : undefined;
  } catch {
    // Accessing sessionStorage throws when site data is blocked.
    return undefined;
  }
}

/**
 * Saves the purchase to complete after sign-in, replacing any previous one.
 *
 * @param storage - Where to save it; `undefined` makes this a no-op.
 * @param purchase - The wishlist and item to purchase.
 * @param now - Current time in milliseconds.
 */
export function savePendingPurchase(
  storage: KeyValueStorage | undefined,
  purchase: PendingPurchase,
  now: number = Date.now(),
): void {
  try {
    storage?.setItem(
      STORAGE_KEY,
      JSON.stringify({ ...purchase, createdAt: now }),
    );
  } catch {
    // Without storage the user is simply not taken back; they can tap again.
  }
}

/**
 * Removes the saved purchase, if any.
 *
 * @param storage - Where it was saved; `undefined` makes this a no-op.
 */
export function clearPendingPurchase(
  storage: KeyValueStorage | undefined,
): void {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clean up if storage is unavailable.
  }
}

/**
 * Returns the saved purchase without removing it. Expired or malformed data is removed.
 *
 * @param storage - Where it was saved.
 * @param now - Current time in milliseconds.
 * @returns The purchase, or `null` if there is no valid one.
 */
export function peekPendingPurchase(
  storage: KeyValueStorage | undefined,
  now: number = Date.now(),
): PendingPurchase | null {
  let raw: string | null;
  try {
    raw = storage?.getItem(STORAGE_KEY) ?? null;
  } catch {
    return null;
  }
  if (raw === null) return null;

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    const { wishlistId, itemId, createdAt } = parsed;
    if (
      isValidId(wishlistId) &&
      isValidId(itemId) &&
      typeof createdAt === "number" &&
      now - createdAt >= 0 &&
      now - createdAt <= PENDING_PURCHASE_TTL_MS
    ) {
      return { wishlistId, itemId };
    }
  } catch {
    // Fall through: malformed data is dropped below.
  }
  clearPendingPurchase(storage);
  return null;
}

/**
 * Returns the saved purchase and removes it, so it is completed at most once.
 *
 * @param storage - Where it was saved.
 * @param now - Current time in milliseconds.
 * @returns The purchase, or `null` if there is no valid one.
 */
export function takePendingPurchase(
  storage: KeyValueStorage | undefined,
  now: number = Date.now(),
): PendingPurchase | null {
  const purchase = peekPendingPurchase(storage, now);
  clearPendingPurchase(storage);
  return purchase;
}

/** The browser surface used by {@link discardPendingPurchaseOnPageRestore}, injectable for tests. */
export interface PageShowTarget {
  addEventListener(
    type: "pageshow",
    listener: (event: { persisted: boolean }) => void,
  ): void;
  removeEventListener(
    type: "pageshow",
    listener: (event: { persisted: boolean }) => void,
  ): void;
}

/**
 * Discards the saved purchase when the browser restores the page from its back-forward cache.
 *
 * That happens when the user leaves Google sign-in with Back: the page comes back as it was,
 * without reloading, so no screen gets the chance to notice the sign-in was abandoned.
 *
 * @param win - The browser window, or `undefined` outside a browser (no-op).
 * @param storage - Where the purchase is saved.
 * @returns A function that removes the listener.
 */
export function discardPendingPurchaseOnPageRestore(
  win: PageShowTarget | undefined,
  storage: KeyValueStorage | undefined,
): () => void {
  if (!win) return () => undefined;
  const onPageShow = (event: { persisted: boolean }) => {
    if (event.persisted) clearPendingPurchase(storage);
  };
  win.addEventListener("pageshow", onPageShow);
  return () => {
    win.removeEventListener("pageshow", onPageShow);
  };
}

/** The parts of the user context that {@link shouldDiscardPendingPurchase} looks at. */
export interface PendingPurchaseSessionState {
  /** Whether the user is still being loaded. */
  loading: boolean;
  /** Whether the session is known: not loading and not left indeterminate by a failed refresh. */
  isSessionReliable: boolean;
  /** The kind of session, or `null` if there is none. */
  sessionType: "anonymous" | "registered" | "incomplete" | null;
}

/**
 * Decides whether a saved purchase belongs to an abandoned sign-in and must be discarded.
 *
 * Only a confirmed session without a registered user proves that the sign-in did not happen.
 * While loading, or when a refresh failed (e.g. a network error right after Google sign-in),
 * the session is unknown, so the purchase is kept for when it resolves.
 *
 * @param state - The current user context state.
 * @returns `true` if the purchase must be discarded.
 */
export function shouldDiscardPendingPurchase({
  loading,
  isSessionReliable,
  sessionType,
}: PendingPurchaseSessionState): boolean {
  return !loading && isSessionReliable && sessionType !== "registered";
}
