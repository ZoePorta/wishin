import {
  Client,
  Account,
  ID,
  OAuthProvider,
  TablesDB,
  AppwriteException,
  type Models,
} from "react-native-appwrite";
import { InvalidOperationError, OAuthCallbackError } from "@wishin/domain";
import type {
  AuthRepository,
  UserRepository,
  Logger,
  LegalAcceptanceRepository,
  LegalAcceptanceRecord,
} from "@wishin/domain";
import type {
  AuthenticatedAuthResult,
  AnonymousAuthResult,
} from "@wishin/domain";
import type { SessionAwareRepository } from "./session-aware-repository.interface";

/**
 * Forgets the session the Appwrite SDK stores in localStorage (`cookieFallback`) for browsers
 * that block its third-party cookie, such as Safari (ADR 035). No-op outside the browser.
 */
function forgetFallbackSession(): void {
  try {
    if (typeof window !== "undefined" && "localStorage" in window) {
      window.localStorage.removeItem("cookieFallback");
    }
  } catch {
    // Storage can be unavailable (e.g. blocked); nothing to forget then.
  }
}

/** Account preference that stores the member's legal acceptance (ADR 037). */
const LEGAL_ACCEPTANCE_PREF = "legalAcceptance";

/**
 * Appwrite implementation of the AuthRepository, UserRepository and LegalAcceptanceRepository.
 */
export class AppwriteAuthRepository
  implements
    AuthRepository,
    UserRepository,
    LegalAcceptanceRepository,
    SessionAwareRepository
{
  private readonly account: Account;
  private readonly tablesDb: TablesDB;
  private resolveSessionInFlight: Promise<Models.User<Models.Preferences> | null> | null =
    null;
  private _currentUser: Models.User<Models.Preferences> | null = null;

  /**
   * Initializes the repository with an Appwrite Client and a Logger.
   * @param client - The Appwrite Client SDK instance.
   * @param endpoint - The Appwrite API endpoint.
   * @param projectId - The Appwrite Project ID.
   * @param databaseId - The ID of the Appwrite database.
   * @param profileCollectionId - The ID of the profiles collection.
   * @param logger - The domain logger for infrastructure events.
   * @param oauthRedirectUrl - The deep-link URL to redirect back to after OAuth (e.g. `wishin://`).
   * @throws {Error} If oauthRedirectUrl is missing or invalid.
   */
  constructor(
    private readonly client: Client,
    private readonly endpoint: string,
    private readonly projectId: string,
    private readonly databaseId: string,
    private readonly profileCollectionId: string,
    private readonly logger: Logger,
    private readonly oauthRedirectUrl: string,
  ) {
    if (!oauthRedirectUrl || oauthRedirectUrl.trim() === "") {
      throw new Error(
        "oauthRedirectUrl is required in AppwriteAuthRepository constructor",
      );
    }
    this.oauthRedirectUrl = oauthRedirectUrl.trim();
    try {
      new URL(this.oauthRedirectUrl);
    } catch {
      throw new Error(
        "oauthRedirectUrl must be a valid URL in AppwriteAuthRepository constructor",
      );
    }
    this.account = new Account(this.client);
    this.tablesDb = new TablesDB(this.client);
  }

  /**
   * Resolves the current session state with memoization.
   *
   * @returns A Promise that resolves to the user object if a session is active, or null otherwise.
   */
  async resolveSession(): Promise<Models.User<Models.Preferences> | null> {
    if (this.resolveSessionInFlight) {
      return this.resolveSessionInFlight;
    }

    this.resolveSessionInFlight = (async () => {
      try {
        this._currentUser = await this.account.get();
        return this._currentUser;
      } catch (error: unknown) {
        if (error instanceof AppwriteException && error.code === 401) {
          this._currentUser = null;
          return null;
        }
        throw error;
      } finally {
        this.resolveSessionInFlight = null;
      }
    })();

    return this.resolveSessionInFlight;
  }

  /**
   * Invalidates the local session cache.
   * Should be called after operations that change session state (login, logout, register).
   */
  private invalidateSessionCache(): void {
    this._currentUser = null;
    this.resolveSessionInFlight = null;
  }

  /**
   * Retrieves the current user's unique identifier.
   *
   * @returns A Promise that resolves to the current user ID, or null if no session is active.
   */
  async getCurrentUserId(): Promise<string | null> {
    const user = await this.resolveSession();
    return user?.$id ?? null;
  }

  /**
   * Determines the current session type to distinguish between guests and members.
   *
   * @returns A Promise that resolves to the session type or null if no session is active.
   * @throws {AppwriteException} For non-404 errors from Appwrite client calls.
   */
  async getSessionType(): Promise<
    "anonymous" | "incomplete" | "registered" | null
  > {
    const user = await this.resolveSession();

    if (!user) {
      return null;
    }

    if (!user.email) {
      return "anonymous";
    }

    try {
      await this.tablesDb.getRow({
        databaseId: this.databaseId,
        tableId: this.profileCollectionId,
        rowId: user.$id,
      });

      return "registered";
    } catch (error) {
      if (error instanceof AppwriteException && error.code === 404) {
        return "incomplete";
      }
      throw error;
    }
  }

  /**
   * Reads the member's legal acceptance from the account preferences (ADR 037).
   *
   * @returns A Promise resolving to the record, or `null` without a session, without a record
   * or with a malformed one.
   * @throws {AppwriteException} For non-401 errors while reading the account.
   */
  async findForCurrentUser(): Promise<LegalAcceptanceRecord | null> {
    const user = await this.resolveSession();
    const stored: unknown = (
      user?.prefs as Record<string, unknown> | undefined
    )?.[LEGAL_ACCEPTANCE_PREF];
    if (typeof stored !== "object" || stored === null) return null;

    const { version, acceptedAt } = stored as Record<string, unknown>;
    if (typeof version !== "string" || typeof acceptedAt !== "string") {
      return null;
    }
    const date = new Date(acceptedAt);
    return Number.isNaN(date.getTime()) ? null : { version, acceptedAt: date };
  }

  /**
   * Saves a member's legal acceptance in the account preferences, keeping the other
   * preferences (Appwrite replaces the whole object) (ADR 037).
   *
   * Reads the signed-in account again instead of using the cached session: another tab
   * may have switched accounts since the acceptance was asked for, and the acceptance
   * must never be recorded on an account that did not give it.
   *
   * @param memberId - The member who accepted.
   * @param record - The acceptance to save.
   * @returns A Promise that resolves once it is saved.
   * @throws {InvalidOperationError} If no member, or another member, is signed in.
   * @throws {AppwriteException} If Appwrite rejects the read or the update.
   */
  async saveForMember(
    memberId: string,
    record: LegalAcceptanceRecord,
  ): Promise<void> {
    this.invalidateSessionCache();
    const user = await this.resolveSession();
    if (!user) {
      throw new InvalidOperationError(
        "Cannot save the legal acceptance without a session",
      );
    }
    if (user.$id !== memberId) {
      throw new InvalidOperationError(
        "Cannot save the legal acceptance: another member is signed in",
      );
    }
    await this.account.updatePrefs({
      prefs: {
        ...user.prefs,
        [LEGAL_ACCEPTANCE_PREF]: {
          version: record.version,
          acceptedAt: record.acceptedAt.toISOString(),
        },
      },
    });
    this.invalidateSessionCache();
  }

  /**
   * Resolves the current session with retries and exponential backoff (ADR 027).
   *
   * @param maxRetries - The maximum number of retries.
   * @returns A Promise that resolves to the user object or null.
   * @private
   */
  private async resolveSessionWithRetry(
    maxRetries = 2,
  ): Promise<Models.User<Models.Preferences> | null> {
    let attempt = 0;
    while (attempt <= maxRetries) {
      const user = await this.resolveSession();
      if (user) return user;

      attempt++;
      if (attempt <= maxRetries) {
        await new Promise((resolve) =>
          setTimeout(resolve, Math.pow(2, attempt - 1) * 100),
        );
      }
    }
    return null;
  }

  /**
   * Registers a new user with email and password.
   * Supports promoting an existing anonymous session if active.
   *
   * @param email - The user's email address.
   * @param password - The user's password.
   * @param username - The display or account username.
   * @returns A Promise that resolves to the authentication result.
   * @throws {AppwriteException} If user creation or promotion fails.
   */
  async register(
    email: string,
    password: string,
    username: string,
  ): Promise<AuthenticatedAuthResult> {
    let isAnonymous = false;
    let userId: string = ID.unique();
    try {
      // Check if there is an active anonymous session to promote (ADR 018)
      const currentUser = await this.resolveSession();
      isAnonymous = currentUser !== null && !currentUser.email;
      if (isAnonymous && currentUser) {
        userId = currentUser.$id;
      }
    } catch (error: unknown) {
      // 401 (Unauthorized) means there is no active session, which is fine.
      // We re-throw any other error (network, server error) to avoid silent failures.
      if (error instanceof AppwriteException && error.code !== 401) {
        throw error;
      }
    }

    // The official Appwrite way to promote an anonymous user is to call updateEmail
    // while the session is active. It converts the account and preserves the userId.
    let user;
    if (isAnonymous) {
      await this.account.updateEmail({
        email,
        password,
      });
      user = await this.account.updateName({
        name: username,
      });
    } else {
      user = await this.account.create({
        userId,
        email,
        password,
        name: username,
      });

      // Auto-login after registration for new users
      await this.account.createEmailPasswordSession({
        email,
        password,
      });
    }

    this.invalidateSessionCache();

    return {
      type: "authenticated",
      userId: user.$id,
      email: user.email,
      name: user.name,
      isNewUser: !isAnonymous,
    };
  }

  /**
   * Logs in a user with email and password.
   *
   * @param email - The user's email address.
   * @param password - The user's password.
   * @returns A Promise that resolves to the authentication result.
   * @throws {AppwriteException} If session creation or account retrieval fails.
   */
  async login(
    email: string,
    password: string,
  ): Promise<AuthenticatedAuthResult> {
    // 1. Check current session state (ADR 027)
    let priorSession: Models.User<Models.Preferences> | null = null;
    try {
      priorSession = await this.resolveSession();
      if (priorSession?.email === email) {
        // Already logged in as the correct user
        return {
          type: "authenticated",
          userId: priorSession.$id,
          email: priorSession.email,
          name: priorSession.name,
          isNewUser: false,
        };
      }
    } catch (error: unknown) {
      // 401 is fine, other errors re-thrown
      if (!(error instanceof AppwriteException && error.code === 401)) {
        throw error;
      }
    }

    // 2. Aggressively attempt to delete any existing session before creating a new one (ADR 027)
    // This is the only way to reliably avoid "prohibited when session is active" errors
    // if the SDK's internal state is out of sync with our cached priorSession.
    try {
      await this.account.deleteSession({ sessionId: "current" });
      this.invalidateSessionCache();
    } catch {
      // Ignore errors (like 401) if no session actually existed
    }

    // 3. Create the new session
    await this.account.createEmailPasswordSession({
      email,
      password,
    });

    this.invalidateSessionCache();

    // Resolve session with retry (ADR 027)
    const user = await this.resolveSessionWithRetry();

    if (!user) {
      throw new Error("Failed to resolve session after login");
    }

    return {
      type: "authenticated",
      userId: user.$id,
      email: user.email,
      name: user.name,
      isNewUser: false,
    };
  }

  /**
   * Generates the URL to initiate Google OAuth2 flow using the Account service.
   *
   * @returns A Promise that resolves to the OAuth initiation URL.
   * @throws {Error} If the Google OAuth2 URL generation fails.
   */
  async getGoogleOAuthUrl(): Promise<string> {
    // eslint-disable-next-line @typescript-eslint/await-thenable
    const oauthUrl = await this.account.createOAuth2Token({
      provider: OAuthProvider.Google,
      success: this.oauthRedirectUrl,
      failure: `${this.oauthRedirectUrl}?oauth_error=true`,
    });

    if (!oauthUrl) {
      throw new Error("Failed to generate Google OAuth2 URL");
    }

    return oauthUrl.toString();
  }

  /**
   * Completes the Google OAuth2 flow using the callback URL parameters.
   *
   * @param callbackUrl - The full URL received from the OAuth2 redirect.
   * @returns A Promise that resolves to the authentication result.
   * @throws {Error} If the callback URL is malformed.
   * @throws {OAuthCallbackError} If Appwrite redirected with an error, the callback lacks userId/secret,
   * or another account is signed in by the time the session is read (e.g. from another tab).
   * @throws {AppwriteException} If session creation or account retrieval fails.
   */
  async completeGoogleOAuth(
    callbackUrl: string,
  ): Promise<AuthenticatedAuthResult> {
    let url: URL;
    try {
      url = new URL(callbackUrl);
    } catch {
      throw new Error("Invalid OAuth2 callback: malformed URL");
    }

    const callbackError = this.parseOAuthCallbackError(url);
    if (callbackError) {
      // The cause comes from query params; log only its type and code
      const cause = callbackError.cause as
        | { type?: unknown; code?: unknown }
        | null
        | undefined;
      this.logger.error("OAuth2 callback returned an error", {
        reason: callbackError.reason,
        type: typeof cause?.type === "string" ? cause.type : undefined,
        code: typeof cause?.code === "number" ? cause.code : undefined,
      });
      throw callbackError;
    }

    const userId = url.searchParams.get("userId");
    const secret = url.searchParams.get("secret");

    if (!userId || !secret) {
      const detail = "Invalid OAuth2 callback: missing userId or secret";
      this.logger.error(detail, { reason: "invalid_callback" });
      throw new OAuthCallbackError(
        "invalid_callback",
        "Google sign-in couldn't be completed. Please try again.",
        { cause: detail },
      );
    }

    try {
      await this.account.createSession({ userId, secret });
    } catch (error: unknown) {
      if (error instanceof AppwriteException && error.code === 401) {
        this.logger.error(
          "OAuth session creation failed with 401. Clearing potentially inconsistent local session state.",
          {
            userId: await this.hashIdentifier(userId),
            errorDetails: error.message,
          },
        );
        try {
          await this.logout();
        } catch (logoutError: unknown) {
          this.logger.error(
            "Failed to logout in completeGoogleOAuth() after 401 error",
            {
              error:
                logoutError instanceof Error
                  ? logoutError.message
                  : String(logoutError),
            },
          );
        }
        throw error;
      }
      throw error;
    }

    this.invalidateSessionCache();

    // Resolve session with retry (ADR 027)
    const user = await this.resolveSessionWithRetry();

    if (!user) {
      throw new Error("Failed to resolve session after OAuth completion");
    }

    // The session is shared between tabs: another one may have signed into a different
    // account since the callback's session was created. Never report that one as signed in
    // here (callers bind the sign-up's legal acceptance to it, ADR 037).
    if (user.$id !== userId) {
      const detail = "OAuth2 callback account is no longer the signed-in one";
      this.logger.error(detail, { reason: "invalid_callback" });
      throw new OAuthCallbackError(
        "invalid_callback",
        "Google sign-in couldn't be completed. Please try again.",
        { cause: detail },
      );
    }

    return {
      type: "authenticated",
      userId: user.$id,
      email: user.email,
      name: user.name,
      isNewUser: undefined,
    };
  }

  /**
   * Extracts the failure Appwrite reports on an OAuth2 redirect.
   * Appwrite appends `error` as a JSON-encoded `{ message, type, code }`; our failure
   * redirect additionally carries `oauth_error=true`.
   *
   * @param url - The parsed callback URL.
   * @returns An OAuthCallbackError describing the failure, or null if the callback reports none.
   */
  private parseOAuthCallbackError(url: URL): OAuthCallbackError | null {
    const rawError = url.searchParams.get("error");
    if (!rawError && !url.searchParams.has("oauth_error")) {
      return null;
    }

    let payload: { message?: unknown; type?: unknown } | null = null;
    try {
      payload = rawError
        ? (JSON.parse(rawError) as { message?: unknown; type?: unknown })
        : null;
    } catch {
      payload = null;
    }

    if (payload?.type === "user_already_exists") {
      return new OAuthCallbackError(
        "account_conflict",
        "This Google account is linked to a different session open in your browser. Sign out of Wishin in your browser (or clear its site data) and try again.",
        { cause: payload },
      );
    }

    // payload.message is unvalidated query-param content: keep it out of the user-facing text
    return new OAuthCallbackError(
      "provider_error",
      "Google sign-in failed. Please try again.",
      { cause: payload ?? rawError },
    );
  }

  /**
   * Deterministically obfuscates an identifier for safe logging using SHA-256 (ADR 018).
   * @param id - The raw identifier to obfuscate.
   * @returns A Promise that resolves to a masked string representation (first 8 hex chars).
   * @private
   */
  private async hashIdentifier(id: string): Promise<string> {
    if (!id) return "****";
    try {
      const msgBuffer = new TextEncoder().encode(id);
      const hashBuffer = await crypto.subtle.digest("SHA-256", msgBuffer);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray
        .map((b) => b.toString(16).padStart(2, "0"))
        .join("")
        .substring(0, 8);
    } catch {
      // Safe fallback if crypto is unavailable: full redaction
      return "****";
    }
  }

  /**
   * Logs out the current user session.
   * The session stored locally for browsers without third-party cookies is forgotten even if
   * the server call fails, so a dead session is never sent again (ADR 035).
   *
   * @returns A Promise that resolves when the logout is complete.
   * @throws {AppwriteException} If session deletion fails.
   */
  async logout(): Promise<void> {
    try {
      await this.account.deleteSession({
        sessionId: "current",
      });
    } finally {
      this.invalidateSessionCache();
      forgetFallbackSession();
    }
  }

  /**
   * Logs an intended user cleanup attempt after a failed registration.
   *
   * @note This method is intentionally a noop or log-only to support the "Incomplete Account" strategy.
   * Auth accounts are preserved to avoid data loss during profile creation failures.
   *
   * @param userId - The unique identifier of the user.
   * @returns A Promise that resolves immediately.
   */
  async cleanupAuthAfterFailedRegistration(userId: string): Promise<void> {
    // Note: The Client SDK Account service does not have a delete method for users.
    // To support "Incomplete Accounts", we avoid deletion and instead rely on UI-driven recovery.
    // We log the attempt for observability as requested, redacting the full userId.
    this.logger.warn(
      `cleanupAuthAfterFailedRegistration called for user [REDACTED]. "Incomplete Account" strategy active: Auth account is preserved even if profile fails.`,
      { userIdObfuscated: await this.hashIdentifier(userId) },
    );
  }

  /**
   * Explicitly starts an anonymous session.
   * @returns A Promise that resolves to the authentication result (anonymous userId).
   * @throws {AppwriteException} If session creation fails.
   */
  async loginAnonymously(): Promise<AnonymousAuthResult> {
    try {
      // Safeguard: Check if we already have Any session.
      // loginAnonymously should only be called if no session is active.
      const user = await this.resolveSession();
      if (user) {
        throw new Error(
          "Creation of an anonymous session is prohibited when a session is active.",
        );
      }
    } catch (error: unknown) {
      if (error instanceof Error && error.message.includes("prohibited")) {
        throw error;
      }
      // 401 is expected if no session
      if (!(error instanceof AppwriteException && error.code === 401)) {
        throw error;
      }
    }

    await this.account.createAnonymousSession();
    this.invalidateSessionCache();

    // 3. Resolve session with retry (ADR 027)
    const user = await this.resolveSessionWithRetry();

    if (!user) {
      throw new Error("Failed to resolve session after anonymous login");
    }

    return {
      type: "anonymous",
      userId: user.$id,
      isNewUser: true,
    };
  }
}
