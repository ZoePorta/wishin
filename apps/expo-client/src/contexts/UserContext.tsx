import React, {
  createContext,
  useContext,
  useState,
  useEffect,
  useMemo,
  useCallback,
  type ReactNode,
} from "react";

import {
  useUserRepository,
  useAuthRepository,
} from "./WishlistRepositoryContext";
import { Config } from "../constants/Config";
import { identifyUser, reportError } from "../utils/observability";
import {
  SESSION_TIMEOUT_MESSAGE,
  classifySessionRefreshError,
} from "../utils/session-refresh-errors";
import { isNetworkError } from "@wishin/infrastructure";
import { createOperationTracker } from "../utils/operation-tracker";
import {
  appliedUserId,
  loadUntilApplied,
  type UserLoadResult,
} from "../utils/load-until-applied";

interface UserContextValue {
  /** The unique identifier of the current user, or null if not loaded yet. */
  userId: string | null;
  /**
   * The type of the current session.
   * - 'anonymous': Guest user with no registered account.
   * - 'incomplete': Registered account but missing profile record.
   * - 'registered': Fully registered user with a profile.
   * - null: Not loaded yet.
   */
  sessionType: "anonymous" | "incomplete" | "registered" | null;
  /** Whether the user ID is currently being fetched. */
  loading: boolean;
  /** Error message if the user ID could not be fetched. */
  error: string | null;
  /** Refetch the current user ID; `null` if none, failed, or superseded by a newer fetch. */
  refetch: () => Promise<string | null>;
  /** Explicitly login as a guest. */
  loginAsGuest: () => Promise<void>;
  /** Whether the session resolution is indeterminate (due to transient errors). */
  sessionIndeterminate: boolean;
  /**
   * Whether the current session identity is reliable.
   * True if not loading and not indeterminate.
   */
  isSessionReliable: boolean;
}

const UserContext = createContext<UserContextValue | undefined>(undefined);

interface UserProviderProps {
  children: ReactNode;
}

/**
 * Provider component that fetches and manages the current user's identity.
 * This should be wrapped around the app after the repository context is available.
 */
export const UserProvider: React.FC<UserProviderProps> = ({ children }) => {
  const repository = useUserRepository();
  const authRepository = useAuthRepository();
  const [userId, setUserId] = useState<string | null>(null);
  const [sessionType, setSessionType] =
    useState<UserContextValue["sessionType"]>(null);
  // Starts loading: the user is fetched on mount, and until then "no session" is not known.
  // Starting at false let screens act on that unknown state (e.g. drop a pending purchase).
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sessionIndeterminate, setSessionIndeterminate] = useState(false);
  // Only the latest fetch may update the user: an older one that resolves later (e.g. a sign-in
  // retry left running after its modal closed) would overwrite a newer identity.
  const fetches = React.useRef(createOperationTracker()).current;

  /**
   * Loads the current user and session type into the context.
   *
   * @returns The user ID (`null` if there is none or loading failed), and whether it was
   *   applied: if a newer load started meanwhile, that one owns the state and this result is
   *   only returned.
   */
  const loadUser = useCallback(async (): Promise<UserLoadResult> => {
    const isCurrent = fetches.start();
    setLoading(true);
    setError(null);
    let timeoutId: NodeJS.Timeout | null = null;
    try {
      // Protective timeout to prevent UI from hanging indefinitely if the repository is stuck (e.g. 503 errors) (ADR 027)
      const timeoutPromise = new Promise<never>((_, reject) => {
        timeoutId = setTimeout(() => {
          reject(new Error(SESSION_TIMEOUT_MESSAGE));
        }, Config.SESSION_TIMEOUT_MS);
      });

      const [id, type] = await Promise.race([
        Promise.all([
          repository.getCurrentUserId(),
          repository.getSessionType(),
        ]),
        timeoutPromise,
      ]);
      if (!isCurrent()) return { id, applied: false };
      setUserId(id);
      setSessionType(type);
      setSessionIndeterminate(false);
      return { id, applied: true };
    } catch (err: unknown) {
      const { keepUser, report } = classifySessionRefreshError(
        err,
        isNetworkError,
      );
      if (report) {
        reportError(err, undefined, { flow: "session_refresh" });
      }
      if (!isCurrent()) return { id: null, applied: false };

      const message =
        err instanceof Error ? err.message : "Failed to fetch user session";
      setError(message);

      if (keepUser) {
        setSessionIndeterminate(true);
        // Keep last known userId and sessionType (ADR 027)
      } else {
        setUserId(null);
        setSessionType(null);
        setSessionIndeterminate(false);
      }

      console.error("UserProvider error:", message);
      return { id: null, applied: true };
    } finally {
      // eslint-disable-next-line @typescript-eslint/no-unnecessary-condition
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
      }
      // A newer fetch is still running: it ends the loading state.
      if (isCurrent()) setLoading(false);
    }
  }, [repository, fetches]);

  /**
   * Reloads the current user.
   *
   * @returns The user ID, or `null` if there is none, loading failed, or a newer load superseded
   *   this one (its ID never reached the state, so it is not a ready session).
   */
  const fetchUser = useCallback(
    async () => appliedUserId(await loadUser()),
    [loadUser],
  );

  const loginAsGuest = useCallback(async () => {
    if (userId) return;

    setLoading(true);
    setError(null);
    try {
      await authRepository.loginAnonymously();
      // The guest ID must reach the state (the purchase waits for it), not just be found.
      const id = await loadUntilApplied(loadUser);

      if (!id) {
        const message = "No user identity resolved after guest login";
        setError(message);
        console.error("loginAsGuest error:", message);
        throw new Error(message);
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : "Failed to login as guest";
      setError(message);
      console.error("loginAsGuest error:", message);
      throw err;
    } finally {
      setLoading(false);
    }
  }, [authRepository, loadUser]);

  useEffect(() => {
    void fetchUser();
  }, [fetchUser]);

  // Tag error reports with the user ID only, so a user's report can be traced (ADR 033).
  useEffect(() => {
    identifyUser(userId);
  }, [userId]);

  const value = useMemo(
    () => ({
      userId,
      sessionType,
      loading,
      error,
      refetch: fetchUser,
      loginAsGuest,
      sessionIndeterminate,
      isSessionReliable: !loading && !sessionIndeterminate,
    }),
    [
      userId,
      sessionType,
      loading,
      error,
      fetchUser,
      loginAsGuest,
      sessionIndeterminate,
    ],
  );

  return <UserContext.Provider value={value}>{children}</UserContext.Provider>;
};

/**
 * Hook to consume the UserContext.
 *
 * @returns {UserContextValue} The current user context value.
 * @throws {Error} if used outside of a UserProvider.
 */
export function useUser() {
  const context = useContext(UserContext);
  if (context === undefined) {
    throw new Error("useUser must be used within a UserProvider");
  }
  return context;
}
