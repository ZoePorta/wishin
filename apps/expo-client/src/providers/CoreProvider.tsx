import React, { useState, useEffect, useMemo, type ReactNode } from "react";
import { View, ActivityIndicator, StyleSheet, Platform } from "react-native";
import { makeRedirectUri } from "expo-auth-session";
import { WishlistRepositoryProvider } from "../contexts/WishlistRepositoryContext";
import { UserProvider } from "../contexts/UserContext";
import { ToastProvider } from "../contexts/ToastContext";
import {
  AppwriteWishlistRepository,
  AppwriteTransactionRepository,
  AppwriteAuthRepository,
  AppwriteProfileRepository,
  AppwriteStorageRepository,
  createAppwriteClient,
  AppwriteException,
  isNetworkError,
  type SessionAwareRepository,
} from "@wishin/infrastructure";
import { Config, ensureAppwriteConfig } from "../constants/Config";
import {
  PersistenceError,
  EnsureProfileUseCase,
  IncompleteRegistrationError,
  OAuthCallbackError,
} from "@wishin/domain";
import { UniversalAlert } from "../utils/Alert";
import { i18n } from "../i18n";
import { getOAuthErrorMessage } from "../utils/auth-errors";
import { logger, observability, reportError } from "../utils/observability";
import { takeOAuthCallbackUrl } from "../utils/oauth-callback-url";
import {
  clearPendingPurchase,
  discardPendingPurchaseOnPageRestore,
  getSessionStorage,
} from "../utils/pending-purchase";
import {
  bindPendingLegalAcceptance,
  clearPendingLegalAcceptance,
  getPendingLegalAcceptanceStorage,
} from "../features/legal/pending-legal-acceptance";
import { isExpectedAuthError } from "../utils/auth-errors";

/**
 * Checks whether a `?error=` query value is the JSON payload Appwrite appends on an
 * OAuth2 redirect (`{ message, type, code }`), so unrelated `error` params are ignored.
 *
 * @param raw - The raw `error` query parameter value.
 * @returns True if the value is a recognized Appwrite error payload.
 */
function isAppwriteOAuthErrorParam(raw: string | null): boolean {
  if (!raw) return false;
  try {
    const parsed = JSON.parse(raw) as { type?: unknown; code?: unknown } | null;
    return (
      typeof parsed === "object" &&
      parsed !== null &&
      (typeof parsed.type === "string" || typeof parsed.code === "number")
    );
  } catch {
    return false;
  }
}

/**
 * Constructs and returns Appwrite-backed repository instances used by the app.
 *
 * This factory does not cache instances; callers are responsible for managing repository lifecycles.
 *
 * @returns An object with the following repositories: `wishlistRepository`, `transactionRepository`, `authRepository`, `profileRepository`, and `storageRepository`.
 */
function createRepositories() {
  ensureAppwriteConfig();

  const client = createAppwriteClient(
    Config.appwrite.endpoint,
    Config.appwrite.projectId,
  );

  const wishlistRepository = new AppwriteWishlistRepository(
    client,
    Config.appwrite.databaseId,
    Config.collections.wishlists,
    Config.collections.wishlistItems,
    logger,
    observability,
  );

  const transactionRepository = new AppwriteTransactionRepository(
    client,
    Config.appwrite.databaseId,
    Config.collections.transactions,
  );

  // Create deep link per Appwrite Expo docs.
  // makeRedirectUri({ scheme: `appwrite-callback-${Config.appwrite.projectId}`, preferLocalhost: true }) generates:
  //   - Web:    http://localhost:<port>
  //   - Native: appwrite-callback-<PROJECT_ID>://
  const oauthRedirectUrl = makeRedirectUri({
    scheme: `appwrite-callback-${Config.appwrite.projectId}`,
    preferLocalhost: true,
  });

  const authRepository = new AppwriteAuthRepository(
    client,
    Config.appwrite.endpoint,
    Config.appwrite.projectId,
    Config.appwrite.databaseId,
    Config.collections.profiles,
    logger,
    oauthRedirectUrl,
  );

  const profileRepository = new AppwriteProfileRepository(
    client,
    Config.appwrite.databaseId,
    Config.collections.profiles,
  );

  const storageRepository = new AppwriteStorageRepository(
    client,
    Config.appwrite.endpoint,
    Config.appwrite.projectId,
    Config.appwrite.bucketId,
    logger,
    observability,
  );

  return {
    wishlistRepository,
    transactionRepository,
    authRepository,
    profileRepository,
    storageRepository,
  };
}

interface CoreProviderProps {
  children: ReactNode;
  onConfigError: (error: Error) => void;
}

/**
 * High-level provider that orchestrates infrastructure initialization.
 * Decouples the UI routing from the repository lifecycle.
 *
 * @param props - The component properties.
 * @param props.children - The children components to wrap.
 * @param props.onConfigError - Callback for handled configuration errors.
 * @returns {JSX.Element} The rendered CoreProvider.
 */
export const CoreProvider: React.FC<CoreProviderProps> = ({
  children,
  onConfigError,
}) => {
  const [isInitialized, setIsInitialized] = useState(false);

  // useMemo ensures repositories are created once per mount/HMR cycle
  const { repos, initError } = useMemo(() => {
    try {
      return { repos: createRepositories(), initError: null };
    } catch (error: unknown) {
      return {
        repos: null,
        initError: error instanceof Error ? error : new Error(String(error)),
      };
    }
  }, []);

  // Leaving Google sign-in with Back restores the page without reloading it (ADR 036).
  useEffect(() => {
    if (Platform.OS !== "web" || typeof window === "undefined") return;
    return discardPendingPurchaseOnPageRestore(window, getSessionStorage());
  }, []);

  useEffect(() => {
    if (initError) {
      reportError(initError, undefined, { flow: "config" });
      onConfigError(initError);
    }
  }, [initError, onConfigError]);

  useEffect(() => {
    if (!repos) return;
    let isMounted = true;

    let timerId: NodeJS.Timeout | null = null;
    const init = async () => {
      try {
        const sessionAwareRepo: SessionAwareRepository = repos.authRepository;

        // Web OAuth Callback Capture
        if (Platform.OS === "web" && typeof window !== "undefined") {
          // The credentials were already taken out of the address bar before Sentry started.
          const callbackUrl = takeOAuthCallbackUrl() ?? window.location.href;
          const params = new URL(callbackUrl).searchParams;
          const userId = params.get("userId");
          const secret = params.get("secret");

          if (params.get("oauth_error")) {
            // Sign-in failed: don't complete a purchase, nor record a sign-up acceptance
            // (ADR 037), on some later, unrelated sign-in.
            clearPendingPurchase(getSessionStorage());
            clearPendingLegalAcceptance(getPendingLegalAcceptanceStorage());
            window.history.replaceState(
              { path: window.location.pathname },
              "",
              window.location.protocol +
                "//" +
                window.location.host +
                window.location.pathname,
            );
            if (isMounted) {
              UniversalAlert.alert(
                i18n.t("auth.google.signInFailedTitle"),
                i18n.t("auth.google.cancelled"),
              );
            }
          } else if (
            (userId && secret) ||
            isAppwriteOAuthErrorParam(params.get("error"))
          ) {
            // Appwrite may redirect back with `?error=` instead of credentials; completeGoogleOAuth surfaces it as OAuthCallbackError
            try {
              const verbatimUrl = callbackUrl;
              // Strip any remaining callback parameters from the URL
              const newUrl =
                window.location.protocol +
                "//" +
                window.location.host +
                window.location.pathname;
              window.history.replaceState({ path: newUrl }, "", newUrl);

              const authResult =
                await repos.authRepository.completeGoogleOAuth(verbatimUrl);
              // This tab started the sign-up: its acceptance belongs to the account Google
              // returned, bound before the session refresh (ADR 037).
              bindPendingLegalAcceptance(
                getPendingLegalAcceptanceStorage(),
                authResult.userId,
              );
              const ensureProfileUseCase = new EnsureProfileUseCase(
                repos.profileRepository,
                logger,
              );
              await ensureProfileUseCase.execute(
                authResult.userId,
                authResult.name,
                authResult.isNewUser,
              );
            } catch (authError) {
              console.error("Failed to complete Web OAuth flow", authError);
              clearPendingPurchase(getSessionStorage());
              clearPendingLegalAcceptance(getPendingLegalAcceptanceStorage());
              // Includes a session created without a profile (IncompleteRegistrationError).
              if (!isExpectedAuthError(authError)) {
                reportError(authError, undefined, { flow: "oauth_callback" });
              }

              if (
                isMounted &&
                !(authError instanceof IncompleteRegistrationError) &&
                !(authError instanceof OAuthCallbackError) &&
                (!(authError instanceof AppwriteException) ||
                  authError.code !== 401)
              ) {
                onConfigError(
                  authError instanceof Error
                    ? authError
                    : new Error(String(authError)),
                );
              }

              if (isMounted) {
                UniversalAlert.alert(
                  i18n.t("auth.google.signInFailedTitle"),
                  getOAuthErrorMessage(
                    authError,
                    i18n.t,
                    i18n.t("auth.google.failed"),
                  ),
                );
              }
            }
          }
        }

        const timeoutPromise = new Promise((_, reject) => {
          timerId = setTimeout(() => {
            reject(new Error("Session resolution timeout"));
          }, Config.SESSION_TIMEOUT_MS);
        });

        // attempt to restore session without forcing creation
        try {
          await Promise.race([
            sessionAwareRepo.resolveSession(),
            timeoutPromise,
          ]);
        } finally {
          if (timerId !== null) {
            clearTimeout(timerId);
          }
        }
      } catch (error) {
        // Log as warning for transient/timeout errors as they are handled by proceeding in unauthenticated state.
        const isTimeout =
          error instanceof Error &&
          error.message === "Session resolution timeout";

        const isAppwriteTransient =
          (error instanceof AppwriteException &&
            (/timeout|network/i.test(error.message) ||
              error.code === 429 ||
              error.code >= 500)) ||
          isNetworkError(error);

        if (isTimeout || isAppwriteTransient) {
          console.warn(
            `Session resolution deferred due to ${isTimeout ? "timeout" : "transient network error"}. Proceeding in unauthenticated state.`,
          );
        } else {
          console.error(
            "Persistent session resolution error during initialization:",
            error,
          );
        }

        // If it's a critical error (not persistence, not timeout, not transient appwrite), we notify via onConfigError
        if (
          !(error instanceof PersistenceError) &&
          !isTimeout &&
          !isAppwriteTransient
        ) {
          reportError(error, undefined, { flow: "session_restore" });
          onConfigError(
            error instanceof Error ? error : new Error(String(error)),
          );
        }
      } finally {
        if (isMounted) {
          setIsInitialized(true);
        }
      }
    };

    void init();

    return () => {
      isMounted = false;
      if (timerId !== null) {
        clearTimeout(timerId);
      }
    };
  }, [repos, onConfigError]);

  if (!isInitialized || !repos) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  return (
    <WishlistRepositoryProvider
      wishlistRepository={repos.wishlistRepository}
      transactionRepository={repos.transactionRepository}
      profileRepository={repos.profileRepository}
      storageRepository={repos.storageRepository}
      userRepository={repos.authRepository}
      authRepository={repos.authRepository}
      legalAcceptanceRepository={repos.authRepository}
      logger={logger}
      observability={observability}
    >
      <UserProvider>
        <ToastProvider>{children}</ToastProvider>
      </UserProvider>
    </WishlistRepositoryProvider>
  );
};

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
});
