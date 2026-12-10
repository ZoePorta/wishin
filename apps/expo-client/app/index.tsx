import React, { useCallback, useState, useEffect } from "react";
import { StyleSheet, View, Platform } from "react-native";
import { Text, Surface, ActivityIndicator, useTheme } from "react-native-paper";
import { useRouter, useLocalSearchParams } from "expo-router";
import * as WebBrowser from "expo-web-browser";
import { makeRedirectUri } from "expo-auth-session";
import { useUser } from "../src/contexts/UserContext";
import { AuthPanel } from "../src/components/auth/AuthPanel";
import {
  useAuthRepository,
  useProfileRepository,
  useLogger,
} from "../src/contexts/WishlistRepositoryContext";
import { EnsureProfileUseCase } from "@wishin/domain";
import { Config } from "../src/constants/Config";
import { validateRedirect } from "../src/utils/url";
import {
  clearPendingPurchase,
  getSessionStorage,
  peekPendingPurchase,
  shouldDiscardPendingPurchase,
} from "../src/utils/pending-purchase";
import { LandingPage } from "../src/features/landing/LandingPage.web";
import { useTranslation } from "react-i18next";
import { getAuthErrorMessage } from "../src/utils/auth-errors";
import {
  bindPendingLegalAcceptance,
  clearPendingLegalAcceptance,
  getPendingLegalAcceptanceStorage,
} from "../src/features/legal/pending-legal-acceptance";

/**
 * Root screen for the Expo client.
 * Orchestrates authentication and initial navigation.
 */
export default function Index() {
  const theme = useTheme();
  const { t } = useTranslation();
  const {
    sessionType,
    loading: userLoading,
    isSessionReliable,
    refetch,
  } = useUser();
  const authRepo = useAuthRepository();
  const profileRepo = useProfileRepository();
  const logger = useLogger();
  const router = useRouter();
  const { redirect } = useLocalSearchParams<{
    redirect?: string | string[];
  }>();
  const [authLoading, setAuthLoading] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [registerError, setRegisterError] = useState<string | null>(null);

  const ensureProfileUseCase = React.useMemo(
    () => new EnsureProfileUseCase(profileRepo, logger),
    [profileRepo, logger],
  );

  const normalizedRedirect = Array.isArray(redirect) ? redirect[0] : redirect;

  // Web Google sign-in started from a wishlist item comes back here: return to that wishlist,
  // which completes the purchase (see pending-purchase.ts).
  const returnWishlistId =
    sessionType === "registered"
      ? (peekPendingPurchase(getSessionStorage())?.wishlistId ?? null)
      : null;

  const handleLogin = useCallback(
    async (email: string, password: string) => {
      setAuthLoading(true);
      setLoginError(null);
      try {
        await authRepo.login(email, password);
        await refetch();
      } catch (error: unknown) {
        console.error("Login failed:", error);
        setLoginError(getAuthErrorMessage(error, t, "login"));
      } finally {
        setAuthLoading(false);
      }
    },
    [authRepo, refetch, t],
  );

  const handleRegister = useCallback(
    async (email: string, password: string, username: string) => {
      setAuthLoading(true);
      setRegisterError(null);
      try {
        const { userId } = await authRepo.register(email, password, username);
        // Before the session refresh, so the legal gate finds it bound (ADR 037).
        bindPendingLegalAcceptance(getPendingLegalAcceptanceStorage(), userId);
        await refetch();
      } catch (error: unknown) {
        console.error("Registration failed:", error);
        clearPendingLegalAcceptance(getPendingLegalAcceptanceStorage());
        setRegisterError(getAuthErrorMessage(error, t, "register"));
      } finally {
        setAuthLoading(false);
      }
    },
    [authRepo, refetch, t],
  );

  const handleGoogleSignIn = useCallback(async () => {
    const url = await authRepo.getGoogleOAuthUrl();

    if (Platform.OS === "web") {
      window.location.href = url;
      return;
    }

    // Must match the success redirect URL Appwrite was given in getGoogleOAuthUrl().
    const redirectUri = makeRedirectUri({
      scheme: `appwrite-callback-${Config.appwrite.projectId}`,
      preferLocalhost: true,
    });

    const result = await WebBrowser.openAuthSessionAsync(url, redirectUri);

    if (result.type !== "success") {
      // The sign-up never happened (ADR 037).
      clearPendingLegalAcceptance(getPendingLegalAcceptanceStorage());
      return;
    }

    let authResult;
    try {
      authResult = await authRepo.completeGoogleOAuth(result.url);
    } catch (error) {
      // A failed sign-up must not leave its acceptance behind.
      clearPendingLegalAcceptance(getPendingLegalAcceptanceStorage());
      throw error;
    }
    // Bound before the session refresh, so the legal gate finds it (ADR 037).
    bindPendingLegalAcceptance(
      getPendingLegalAcceptanceStorage(),
      authResult.userId,
    );
    try {
      await ensureProfileUseCase.execute(
        authResult.userId,
        authResult.name,
        authResult.isNewUser,
      );
    } catch (error) {
      clearPendingLegalAcceptance(getPendingLegalAcceptanceStorage());
      throw error;
    } finally {
      await refetch();
    }
  }, [authRepo, ensureProfileUseCase, refetch]);

  // Redirection logic
  useEffect(() => {
    if (
      shouldDiscardPendingPurchase({
        loading: userLoading,
        isSessionReliable,
        sessionType,
      })
    ) {
      // No sign-in came back from Google: a saved purchase belongs to an abandoned attempt.
      // An indeterminate session (e.g. a network error) keeps it for when it resolves.
      clearPendingPurchase(getSessionStorage());
    }
    if (!userLoading && sessionType === "registered") {
      if (normalizedRedirect) {
        router.replace(validateRedirect(normalizedRedirect));
      } else if (returnWishlistId) {
        router.replace(validateRedirect(`/wishlist/${returnWishlistId}`));
      } else {
        router.replace("/owner/dashboard");
      }
    }
  }, [
    userLoading,
    isSessionReliable,
    sessionType,
    router,
    normalizedRedirect,
    returnWishlistId,
  ]);

  if (userLoading) {
    return (
      <Surface style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
      </Surface>
    );
  }

  // SHOW LANDING ONLY ON WEB
  if (Platform.OS === "web" && sessionType !== "registered") {
    return <LandingPage />;
  }

  if (sessionType === "registered") {
    return (
      <Surface style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={theme.colors.primary} />
        <Text variant="bodyLarge" style={styles.redirectText}>
          {returnWishlistId
            ? t("home.returningToWishlist")
            : t("home.redirecting")}
        </Text>
      </Surface>
    );
  }

  if (sessionType === "incomplete") {
    return (
      <Surface style={styles.container}>
        <View style={styles.centerContent}>
          <Text variant="headlineLarge" style={styles.title}>
            {t("home.almostThereTitle")}
          </Text>
          <Text variant="bodyLarge" style={styles.subtitle}>
            {t("home.almostThereMessage")}
          </Text>
        </View>
      </Surface>
    );
  }

  return (
    <Surface
      style={[styles.container, { backgroundColor: theme.colors.background }]}
    >
      <View style={styles.header}>
        <Text
          variant="displayLarge"
          style={[styles.brandTitle, { color: theme.colors.primary }]}
        >
          Wishin
        </Text>
        <Text
          variant="titleMedium"
          style={[
            styles.brandSubtitle,
            { color: theme.colors.onSurfaceVariant },
          ]}
        >
          {t("home.tagline")}
        </Text>
      </View>

      <AuthPanel
        onLogin={handleLogin}
        onRegister={handleRegister}
        onGoogleSignIn={handleGoogleSignIn}
        loading={authLoading}
        loginError={loginError}
        registerError={registerError}
      />
    </Surface>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 24,
    justifyContent: "center",
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  redirectText: {
    marginTop: 24,
  },
  header: {
    alignItems: "center",
    marginBottom: 64,
  },
  brandTitle: {
    fontWeight: "900",
    letterSpacing: -1,
  },
  brandSubtitle: {
    marginTop: 8,
    textAlign: "center",
  },
  centerContent: {
    alignItems: "center",
    justifyContent: "center",
  },
  title: {
    textAlign: "center",
    marginBottom: 16,
    fontWeight: "700",
  },
  subtitle: {
    textAlign: "center",
    opacity: 0.8,
  },
});
