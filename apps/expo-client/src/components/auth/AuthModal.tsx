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
   * @returns Resolves once the modal closed or the retry is shown; never throws.
   */
  const finishSignIn = useCallback(async () => {
    const userId = await refreshSessionAfterSignIn(refetch);
    if (!userId) {
      setSessionNotReady(true);
      return;
    }
    setSessionNotReady(false);
    onAuthenticated?.();
    onDismiss();
  }, [refetch, onAuthenticated, onDismiss]);

  const handleRetrySession = useCallback(async () => {
    setRetryingSession(true);
    try {
      await finishSignIn();
    } finally {
      setRetryingSession(false);
    }
  }, [finishSignIn]);

  // Reset state when visibility changes
  React.useEffect(() => {
    if (visible && !lastVisible) {
      setLoginError(null);
      setRegisterError(null);
      setLoading(false);
      setSessionNotReady(false);
    }
    setLastVisible(visible);
  }, [visible, lastVisible]);

  const handleLogin = useCallback(
    async (email: string, password: string) => {
      setLoading(true);
      setLoginError(null);
      try {
        await loginUseCase.execute({ email, password });
        await finishSignIn();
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
    [loginUseCase, finishSignIn, t],
  );

  const handleRegister = useCallback(
    async (email: string, password: string, username: string) => {
      setLoading(true);
      setRegisterError(null);
      try {
        await registerUseCase.execute({ email, password, username });
        await finishSignIn();
      } catch (error: unknown) {
        console.error("Registration failed:", error);
        if (!isExpectedAuthError(error)) {
          reportError(error, undefined, { flow: "register" });
        }
        setRegisterError(getAuthErrorMessage(error, t, "register"));
      } finally {
        setLoading(false);
      }
    },
    [registerUseCase, finishSignIn, t],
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
      // User cancelled or the browser session failed
      return;
    }

    const authResult = await authRepo.completeGoogleOAuth(result.url);
    await ensureProfileUseCase.execute(
      authResult.userId,
      authResult.name,
      authResult.isNewUser,
    );
    await finishSignIn();
  }, [authRepo, ensureProfileUseCase, finishSignIn, onBeforeRedirect]);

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
