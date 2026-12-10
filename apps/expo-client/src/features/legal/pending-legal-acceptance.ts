import type { KeyValueStorage } from "../../utils/pending-purchase";

/**
 * Legal acceptance given in the sign-up form, kept until the new account exists (ADR 037).
 *
 * The boxes are ticked before the account exists, so there is nowhere to save the acceptance
 * yet; on web, Google sign-up even leaves the app and comes back. The form saves it here, and
 * `LegalAcceptanceGate` records it on the account as soon as the member is signed in, instead
 * of asking a second time.
 *
 * It must only ever reach the account that was just created (the session is shared between
 * tabs): an email sign-up is bound to its new account ID once it succeeds and forgotten if it
 * fails; a Google sign-up only applies to an account created after the boxes were ticked.
 */

/** Short on purpose: it must never apply to a later, unrelated sign-in on the same device. */
export const PENDING_LEGAL_ACCEPTANCE_TTL_MS = 15 * 60 * 1000;

const STORAGE_KEY = "wishin.pendingLegalAcceptance";
const VERSION_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/**
 * How far the device clock may be ahead of Appwrite's when checking that a Google account was
 * created by this sign-up.
 */
export const REGISTRATION_CLOCK_SKEW_MS = 2 * 60 * 1000;

/** How the sign-up form was submitted. */
export type SignUpMethod = "email" | "google";

/** An acceptance given in the sign-up form, not yet recorded on an account. */
export interface PendingLegalAcceptance {
  /** Version of the legal texts accepted (`YYYY-MM-DD`). */
  version: string;
  /** When the boxes were ticked, in milliseconds (device clock). */
  createdAt: number;
  /** How the user signed up. */
  method: SignUpMethod;
  /** The account the email sign-up created; never set for Google. */
  memberId?: string;
}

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
 * @param method - How the user is signing up.
 * @param now - Current time in milliseconds.
 */
export function savePendingLegalAcceptance(
  storage: KeyValueStorage | undefined,
  version: string,
  method: SignUpMethod,
  now: number = Date.now(),
): void {
  const pending: PendingLegalAcceptance = { version, createdAt: now, method };
  write(storage, pending);
}

/**
 * Binds a pending email sign-up to the account it created. Call it once the account exists
 * and before the session is refreshed, so the gate never sees it unbound.
 *
 * @param storage - Where it was saved; `undefined` makes this a no-op.
 * @param memberId - The ID of the new account.
 */
export function bindPendingLegalAcceptance(
  storage: KeyValueStorage | undefined,
  memberId: string,
): void {
  const pending = read(storage);
  if (pending?.method !== "email" || pending.memberId !== undefined) return;
  write(storage, { ...pending, memberId });
}

/**
 * Forgets the pending acceptance, e.g. when the sign-up failed or the user logs in instead.
 *
 * @param storage - Where it was saved; `undefined` makes this a no-op.
 */
export function clearPendingLegalAcceptance(
  storage: KeyValueStorage | undefined,
): void {
  try {
    storage?.removeItem(STORAGE_KEY);
  } catch {
    // Nothing to clear without storage.
  }
}

/**
 * Returns the pending acceptance and forgets it, so it is used at most once.
 *
 * @param storage - Where it was saved; `undefined` returns `null`.
 * @param now - Current time in milliseconds.
 * @returns The pending acceptance, or `null` if there is none, it expired or it is invalid.
 */
export function takePendingLegalAcceptance(
  storage: KeyValueStorage | undefined,
  now: number = Date.now(),
): PendingLegalAcceptance | null {
  const pending = read(storage);
  clearPendingLegalAcceptance(storage);
  if (
    !pending ||
    now - pending.createdAt > PENDING_LEGAL_ACCEPTANCE_TTL_MS ||
    now < pending.createdAt
  ) {
    return null;
  }
  return pending;
}

/**
 * Whether a pending acceptance was given by the signed-in member: an email sign-up must have
 * created this very account, and a Google sign-up must have created an account no older than
 * the ticked boxes (an existing account signing in with Google did not sign up now).
 *
 * @param pending - The pending acceptance.
 * @param member - The signed-in member and when their account was created (`null` if unknown).
 * @returns Whether the acceptance may be recorded on that member's account.
 */
export function pendingAcceptanceAppliesTo(
  pending: PendingLegalAcceptance,
  member: { id: string; registeredAt: Date | null },
): boolean {
  if (pending.method === "email") return pending.memberId === member.id;
  if (!member.registeredAt) return false;
  return (
    member.registeredAt.getTime() >=
    pending.createdAt - REGISTRATION_CLOCK_SKEW_MS
  );
}

/**
 * Reads and validates the stored value without removing it.
 *
 * @param storage - Where it was saved.
 * @returns The pending acceptance, or `null` if missing or invalid.
 */
function read(
  storage: KeyValueStorage | undefined,
): PendingLegalAcceptance | null {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return null;
    const { version, createdAt, method, memberId } = JSON.parse(raw) as Record<
      string,
      unknown
    >;
    if (
      typeof version !== "string" ||
      !VERSION_PATTERN.test(version) ||
      typeof createdAt !== "number" ||
      (method !== "email" && method !== "google") ||
      (memberId !== undefined && typeof memberId !== "string")
    ) {
      return null;
    }
    return memberId === undefined
      ? { version, createdAt, method }
      : { version, createdAt, method, memberId };
  } catch {
    return null;
  }
}

/**
 * Stores the pending acceptance.
 *
 * @param storage - Where to save it.
 * @param pending - The value to save.
 */
function write(
  storage: KeyValueStorage | undefined,
  pending: PendingLegalAcceptance,
): void {
  try {
    storage?.setItem(STORAGE_KEY, JSON.stringify(pending));
  } catch {
    // Without storage the member is simply asked again once signed in.
  }
}
