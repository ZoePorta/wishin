import type { KeyValueStorage } from "../../utils/pending-purchase";

/**
 * Legal acceptance given in the sign-up form, kept until the new account exists (ADR 037).
 *
 * The boxes are ticked before the account exists, so there is nowhere to save the acceptance
 * yet; on web, Google sign-up even leaves the app and comes back. The form saves it here, and
 * `LegalAcceptanceGate` records it on the account as soon as the member is signed in, instead
 * of asking a second time.
 *
 * It must only ever reach the account of that sign-up (the session is shared between tabs):
 * once the sign-up succeeds, the flow that started it binds it to the account it returned
 * (registration result, or the Google callback in the same tab) before refreshing the session,
 * and forgets it if the sign-up fails. Only a bound record is ever recorded.
 */

/** Short on purpose: it must never apply to a later, unrelated sign-in on the same device. */
export const PENDING_LEGAL_ACCEPTANCE_TTL_MS = 15 * 60 * 1000;

const STORAGE_KEY = "wishin.pendingLegalAcceptance";
const VERSION_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

/** An acceptance given in the sign-up form, not yet recorded on an account. */
export interface PendingLegalAcceptance {
  /** Version of the legal texts accepted (`YYYY-MM-DD`). */
  version: string;
  /** When the boxes were ticked, in milliseconds (device clock). */
  createdAt: number;
  /** The account the sign-up signed into; unset until it succeeds. */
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
 * @param now - Current time in milliseconds.
 */
export function savePendingLegalAcceptance(
  storage: KeyValueStorage | undefined,
  version: string,
  now: number = Date.now(),
): void {
  write(storage, { version, createdAt: now });
}

/**
 * Binds the pending acceptance to the account its sign-up signed into. Call it from the flow
 * that started the sign-up, once it succeeded and before the session is refreshed, so the
 * gate never sees it unbound. Does nothing if there is no pending acceptance (e.g. the login
 * form discarded it) or it is already bound.
 *
 * @param storage - Where it was saved; `undefined` makes this a no-op.
 * @param memberId - The ID of the account.
 */
export function bindPendingLegalAcceptance(
  storage: KeyValueStorage | undefined,
  memberId: string,
): void {
  const pending = read(storage);
  if (!pending || pending.memberId !== undefined) return;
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
 * Whether a pending acceptance was given by the signed-in member: only a record bound to that
 * very account counts (an unbound one comes from a sign-up that never finished).
 *
 * @param pending - The pending acceptance.
 * @param memberId - The signed-in member.
 * @returns Whether the acceptance may be recorded on that member's account.
 */
export function pendingAcceptanceAppliesTo(
  pending: PendingLegalAcceptance,
  memberId: string,
): boolean {
  return pending.memberId !== undefined && pending.memberId === memberId;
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
    const { version, createdAt, memberId } = JSON.parse(raw) as Record<
      string,
      unknown
    >;
    if (
      typeof version !== "string" ||
      !VERSION_PATTERN.test(version) ||
      typeof createdAt !== "number" ||
      (memberId !== undefined && typeof memberId !== "string")
    ) {
      return null;
    }
    return memberId === undefined
      ? { version, createdAt }
      : { version, createdAt, memberId };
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
