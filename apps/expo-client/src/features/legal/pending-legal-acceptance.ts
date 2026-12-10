import type { KeyValueStorage } from "../../utils/pending-purchase";

/**
 * Legal acceptance given in the sign-up form, kept until the new account exists (ADR 037).
 *
 * The boxes are ticked before the account exists, so there is nowhere to save the acceptance
 * yet; on web, Google sign-up even leaves the app and comes back. The form saves it here, and
 * `LegalAcceptanceGate` records it on the account as soon as the member is signed in, instead
 * of asking a second time.
 */

/** Short on purpose: it must never apply to a later, unrelated sign-in on the same device. */
export const PENDING_LEGAL_ACCEPTANCE_TTL_MS = 15 * 60 * 1000;

const STORAGE_KEY = "wishin.pendingLegalAcceptance";
const VERSION_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** Fallback for native, where the sign-up flow never leaves the app. */
const memory = new Map<string, string>();
const memoryStorage: KeyValueStorage = {
  getItem: (key) => memory.get(key) ?? null,
  setItem: (key, value) => {
    memory.set(key, value);
  },
  removeItem: (key) => {
    memory.delete(key);
  },
};

/**
 * Where to keep the pending acceptance: `sessionStorage` in the browser (it survives the
 * Google redirect), memory elsewhere.
 *
 * @returns The storage to use.
 */
export function getPendingLegalAcceptanceStorage(): KeyValueStorage {
  try {
    // React Native defines `window` but not `sessionStorage`.
    if (typeof window !== "undefined" && "sessionStorage" in window) {
      return window.sessionStorage;
    }
  } catch {
    // Accessing sessionStorage throws when site data is blocked.
  }
  return memoryStorage;
}

/**
 * Saves that the user ticked the boxes, replacing any previous value.
 *
 * @param storage - Where to save it; `undefined` makes this a no-op.
 * @param version - The version of the legal texts accepted.
 * @param now - Current time in milliseconds.
 */
export function savePendingLegalAcceptance(
  storage: KeyValueStorage | undefined,
  version: string,
  now: number = Date.now(),
): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify({ version, createdAt: now }));
  } catch {
    // Without storage the member is simply asked again once signed in.
  }
}

/**
 * Returns the pending acceptance and forgets it, so it is used at most once.
 *
 * @param storage - Where it was saved; `undefined` returns `null`.
 * @param now - Current time in milliseconds.
 * @returns The accepted version, or `null` if there is none, it expired or it is invalid.
 */
export function takePendingLegalAcceptance(
  storage: KeyValueStorage | undefined,
  now: number = Date.now(),
): string | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(STORAGE_KEY);
    storage.removeItem(STORAGE_KEY);
    if (!raw) return null;

    const parsed = JSON.parse(raw) as {
      version?: unknown;
      createdAt?: unknown;
    };
    const { version, createdAt } = parsed;
    if (
      typeof version !== "string" ||
      !VERSION_PATTERN.test(version) ||
      typeof createdAt !== "number" ||
      now - createdAt > PENDING_LEGAL_ACCEPTANCE_TTL_MS ||
      now < createdAt
    ) {
      return null;
    }
    return version;
  } catch {
    return null;
  }
}
