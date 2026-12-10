import React, { useCallback, useState } from "react";
import { StyleSheet, Platform, View } from "react-native";
import {
  Portal,
  Modal,
  IconButton,
  Button,
  Text,
  useTheme,
} from "react-native-paper";
import * as WebBrowser from "expo-web-browser";
import { makeRedirectUri } from "expo-auth-session";
import { AuthPanel } from "./AuthPanel";
import { Config } from "../../constants/Config";
import {
  useAuthRepository,
  useProfileRepository,
  useLogger,
} from "../../contexts/WishlistRepositoryContext";
import { useUser } from "../../contexts/UserContext";
import {
  RegisterUserUseCase,
  LoginUserUseCase,
  EnsureProfileUseCase,
} from "@wishin/domain";
import { commonStyles } from "../../theme/common-styles";
import { useTranslation } from "react-i18next";
import {
  getAuthErrorMessage,
  isExpectedAuthError,
} from "../../utils/auth-errors";
import { reportError } from "../../utils/observability";
import { refreshSessionAfterSignIn } from "../../utils/session-after-sign-in";
import { createOperationTracker } from "../../utils/operation-tracker";
import {
  clearPendingPurchase,
  getSessionStorage,
} from "../../utils/pending-purchase";
import {
  bindPendingLegalAcceptance,
  clearPendingLegalAcceptance,
  getPendingLegalAcceptanceStorage,
} from "../../features/legal/pending-legal-acceptance";

/**
 * Props for the authentication modal.
 */
interface AuthModalProps {
  /** Indicates whether the modal is visible. */
  visible: boolean;
  /** Called when the modal should be dismissed. */
  onDismiss: () => void;
  /** Optional initial mode to show ('login' or 'register'). */
  initialMode?: "login" | "register";
  /**
   * Called once the user signed in or registered without leaving the screen
   * (email/password, or Google on native), right before the modal closes.
   */
  onAuthenticated?: () => void;
  /**
   * Called right before web Google sign-in leaves the app. The screen is reloaded on return,
   * so this is the last chance to save what the user was doing.
   */
  onBeforeRedirect?: () => void;
}

/**
 * Modal that wraps AuthPanel to allow login/registration without page navigation.
 * Supports email/password authentication and Google OAuth2 sign-in.
 */
export const AuthModal: React.FC<AuthModalProps> = ({
  visible,
  onDismiss,
  initialMode = "login",
  onAuthenticated,
  onBeforeRedirect,
}) => {
  const theme = useTheme();
  const { t } = useTranslation();
  const authRepo = useAuthRepository();
  const profileRepo = useProfileRepository();
  const logger = useLogger();
  const { refetch } = useUser();
  const [loading, setLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [registerError, setRegisterError] = useState<string | null>(null);
  const [lastVisible, setLastVisible] = useState(false);
  // Signed in, but the user could not be loaded afterwards: offer to retry the load.
  const [sessionNotReady, setSessionNotReady] = useState(false);
  const [retryingSession, setRetryingSession] = useState(false);
  // Closing or reopening the modal makes a sign-in still in progress stale.
  const operations = React.useRef(createOperationTracker()).current;

  // Memoize use cases
  const registerUseCase = React.useMemo(
    () => new RegisterUserUseCase(authRepo, profileRepo, logger),
    [authRepo, profileRepo, logger],
  );

  const loginUseCase = React.useMemo(
    () => new LoginUserUseCase(authRepo, profileRepo, logger),
    [authRepo, profileRepo, logger],
  );

  const ensureProfileUseCase = React.useMemo(
    () => new EnsureProfileUseCase(profileRepo, logger),
    [profileRepo, logger],
  );

  /**
   * Finishes a successful sign-in: loads the user (retrying only the load, never the sign-in)
   * and closes the modal once the session is ready. If it never gets ready, the modal stays
   * open with a retry, so anything waiting for the session (a purchase) isn't silently lost.
   *
   * @param isCurrent - Whether this sign-in still applies; a stale result is ignored.
   * @returns Resolves once the modal closed or the retry is shown; never throws.
   */
  const finishSignIn = useCallback(
    async (isCurrent: () => boolean) => {
      const userId = await refreshSessionAfterSignIn(refetch, { isCurrent });
      // The modal was closed or reopened meanwhile: this result is for an earlier attempt.
      if (!isCurrent()) return;
      if (!userId) {
        setSessionNotReady(true);
        return;
      }
      setSessionNotReady(false);
      onAuthenticated?.();
      onDismiss();
    },
    [refetch, onAuthenticated, onDismiss],
  );

  const handleRetrySession = useCallback(async () => {
    const isCurrent = operations.start();
    setRetryingSession(true);
    try {
      await finishSignIn(isCurrent);
    } finally {
      // A retry left over from before the modal was reopened must not touch the new one.
      if (isCurrent()) setRetryingSession(false);
    }
  }, [finishSignIn, operations]);

  // Reset state when visibility changes
  React.useEffect(() => {
    if (visible !== lastVisible) operations.invalidate();
    if (visible && !lastVisible) {
      setLoginError(null);
      setRegisterError(null);
      setLoading(false);
      setSessionNotReady(false);
      setRetryingSession(false);
    }
    setLastVisible(visible);
  }, [visible, lastVisible, operations]);

  const handleLogin = useCallback(
    async (email: string, password: string) => {
      const isCurrent = operations.start();
      setLoading(true);
      setLoginError(null);
      // A purchase saved before a Google sign-in that never came back is not this sign-in's (ADR 036).
      clearPendingPurchase(getSessionStorage());
      try {
        await loginUseCase.execute({ email, password });
        await finishSignIn(isCurrent);
      } catch (error: unknown) {
        console.error("Login failed:", error);
        if (!isExpectedAuthError(error)) {
          reportError(error, undefined, { flow: "login" });
        }
        setLoginError(getAuthErrorMessage(error, t, "login"));
      } finally {
        setLoading(false);
      }
    },
    [loginUseCase, finishSignIn, operations, t],
  );

  const handleRegister = useCallback(
    async (email: string, password: string, username: string) => {
      const isCurrent = operations.start();
      setLoading(true);
      setRegisterError(null);
      clearPendingPurchase(getSessionStorage());
      try {
        const memberId = await registerUseCase.execute({
          email,
          password,
          username,
        });
        // Before the session refresh, so the legal gate finds it bound (ADR 037). A sign-up
        // the modal has left must not touch the acceptance of a newer attempt.
        if (isCurrent()) {
          bindPendingLegalAcceptance(
            getPendingLegalAcceptanceStorage(),
            memberId,
          );
        }
        await finishSignIn(isCurrent);
      } catch (error: unknown) {
        console.error("Registration failed:", error);
        if (isCurrent()) {
          clearPendingLegalAcceptance(getPendingLegalAcceptanceStorage());
        }
        if (!isExpectedAuthError(error)) {
          reportError(error, undefined, { flow: "register" });
        }
        setRegisterError(getAuthErrorMessage(error, t, "register"));
      } finally {
        setLoading(false);
      }
    },
    [registerUseCase, finishSignIn, operations, t],
  );

  /**
   * Handles the Google OAuth2 sign-in flow.
   *
   * On Web: Fallbacks to default browser redirection since popups often drop opener context
   * across multiple SSO redirects.
   * On Native: Opens an in-app browser session via `openAuthSessionAsync` with the derived scheme.
   *
   * @throws {Error} If the OAuth URL generation, browser session, or flow completion fails.
   */
  const handleGoogleSignIn = useCallback(async () => {
    const isCurrent = operations.start();
    const url = await authRepo.getGoogleOAuthUrl();

    if (Platform.OS === "web") {
      // Direct redirect is more reliable on web than popups due to COOP/opener policies
      onBeforeRedirect?.();
      window.location.href = url;
      // We do not continue here; the app will reload and CoreProvider will handle the redirect payload
      return;
    }

    // Native flow: must match the success redirect URL Appwrite was given in getGoogleOAuthUrl().
    const redirectUri = makeRedirectUri({
      scheme: `appwrite-callback-${Config.appwrite.projectId}`,
      preferLocalhost: true,
    });

    const result = await WebBrowser.openAuthSessionAsync(url, redirectUri);

    if (result.type !== "success") {
      // User cancelled or the browser session failed: the sign-up never happened (ADR 037).
      if (isCurrent()) {
        clearPendingLegalAcceptance(getPendingLegalAcceptanceStorage());
      }
      return;
    }

    try {
      const authResult = await authRepo.completeGoogleOAuth(result.url);
      // Bound before the session refresh, so the legal gate finds it (ADR 037). A sign-in the
      // modal has left must not touch the acceptance of a newer attempt.
      if (isCurrent()) {
        bindPendingLegalAcceptance(
          getPendingLegalAcceptanceStorage(),
          authResult.userId,
        );
      }
      await ensureProfileUseCase.execute(
        authResult.userId,
        authResult.name,
        authResult.isNewUser,
      );
    } catch (error) {
      // A failed sign-up must not leave its acceptance behind.
      if (isCurrent()) {
        clearPendingLegalAcceptance(getPendingLegalAcceptanceStorage());
      }
      throw error;
    }
    await finishSignIn(isCurrent);
  }, [
    authRepo,
    ensureProfileUseCase,
    finishSignIn,
    onBeforeRedirect,
    operations,
  ]);

  return (
    <Portal>
      <Modal
        visible={visible}
        onDismiss={onDismiss}
        contentContainerStyle={[
          styles.modalContent,
          commonStyles.modalContent,
          { backgroundColor: theme.colors.surface },
        ]}
      >
        <IconButton
          icon="close"
          size={24}
          onPress={onDismiss}
          style={styles.closeButton}
        />
        {sessionNotReady ? (
          <View style={styles.sessionNotReady}>
            <Text
              variant="titleLarge"
              accessibilityRole="header"
              style={styles.sessionNotReadyText}
            >
              {t("auth.sessionNotReady.title")}
            </Text>
            <Text
              variant="bodyMedium"
              style={[
                styles.sessionNotReadyText,
                { color: theme.colors.onSurfaceVariant },
              ]}
            >
              {t("auth.sessionNotReady.message")}
            </Text>
            <Button
              mode="contained"
              onPress={() => {
                void handleRetrySession();
              }}
              loading={retryingSession}
              disabled={retryingSession}
              contentStyle={commonStyles.minimumTouchTarget}
            >
              {t("common.retry")}
            </Button>
          </View>
        ) : (
          <AuthPanel
            onLogin={handleLogin}
            onRegister={handleRegister}
            onGoogleSignIn={handleGoogleSignIn}
            loading={loading}
            loginError={loginError}
            registerError={registerError}
            initialMode={initialMode}
          />
        )}
      </Modal>
    </Portal>
  );
};

const styles = StyleSheet.create({
  modalContent: {
    margin: 20,
    padding: 0,
    borderRadius: 28,
    overflow: "hidden",
    minHeight: 400,
  },
  sessionNotReady: {
    flex: 1,
    justifyContent: "center",
    padding: 24,
    paddingTop: 64, // Clear of the close button
    gap: 16,
  },
  sessionNotReadyText: {
    textAlign: "center",
  },
  closeButton: {
    position: "absolute",
    top: 8,
    right: 8,
    zIndex: 10,
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
    margin: 0,
  },
});
