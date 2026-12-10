import { Stack, useNavigationContainerRef } from "expo-router";
import * as Sentry from "@sentry/react-native";
import { useState, useEffect } from "react";
import { StatusBar } from "expo-status-bar";
import { StyleSheet, useColorScheme, Platform } from "react-native";
import { PaperProvider, Surface, useTheme } from "react-native-paper";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { combinedTheme, fallbackTheme } from "../src/theme";
import type { AppTheme } from "../src/theme";
import { AppErrorBoundary } from "../src/components/core/AppErrorBoundary";
import { ConfigErrorScreen } from "../src/components/core/ConfigErrorScreen";
import { GeneralErrorScreen } from "../src/components/core/GeneralErrorScreen";
import { CoreProvider } from "../src/providers/CoreProvider";
import { Header } from "../src/components/layout/Header";
import { LegalAcceptanceGate } from "../src/features/legal/LegalAcceptanceGate";
import * as SplashScreen from "expo-splash-screen";
import { useFonts } from "expo-font";
import { Aclonica_400Regular } from "@expo-google-fonts/aclonica";
import { VarelaRound_400Regular } from "@expo-google-fonts/varela-round";
import { Layout } from "../src/constants/Layout";
import { useTranslation } from "react-i18next";
import { useDeviceLanguageSync } from "../src/i18n";
import { Config } from "../src/constants/Config";
import {
  initObservability,
  navigationIntegration,
} from "../src/utils/observability";
import { stripOAuthCallbackCredentials } from "../src/utils/oauth-callback-url";

// Before Sentry starts, so Session Replay never records the sign-in secret in the URL.
stripOAuthCallbackCredentials(
  Platform.OS === "web" && typeof window !== "undefined" ? window : undefined,
);

// Before anything renders, so errors during startup are captured too (ADR 033).
initObservability({ ...Config.sentry, platform: Platform.OS });

SplashScreen.preventAutoHideAsync().catch((e: unknown) => {
  console.error("Failed to prevent splash screen auto hide", e);
});

/**
 * Root orchestrator component that manages dependencies and routing.
 * Wrapped with `Sentry.wrap` so render errors and touch breadcrumbs reach Sentry.
 */
function Root() {
  const [initError, setInitError] = useState<Error | null>(null);
  const colorScheme = useColorScheme();
  useDeviceLanguageSync();

  const [fontsLoaded, fontError] = useFonts({
    Aclonica_400Regular,
    VarelaRound_400Regular,
  });

  const baseTheme = fontError ? fallbackTheme : combinedTheme;
  const theme = colorScheme === "dark" ? baseTheme.dark : baseTheme.light;

  useEffect(() => {
    if (fontError) {
      console.error("Custom fonts failed to load", fontError);
    }

    if (fontsLoaded || fontError) {
      SplashScreen.hideAsync().catch((e: unknown) => {
        console.error("Failed to hide splash screen", e);
      });
    }
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError && Platform.OS !== "web") {
    return null;
  }

  return (
    <GestureHandlerRootView style={styles.container}>
      <SafeAreaProvider>
        <PaperProvider theme={theme}>
          {initError ? (
            <ConfigErrorScreen
              onRetry={() => {
                setInitError(null);
              }}
            />
          ) : (
            <AppErrorBoundary fallback={<GeneralErrorScreen />}>
              <CoreProvider onConfigError={setInitError}>
                <RootLayout />
              </CoreProvider>
            </AppErrorBoundary>
          )}
        </PaperProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

/**
 * UI shell for the application including navigation and theme management.
 */
function RootLayout() {
  const theme = useTheme<AppTheme>();
  const colorScheme = useColorScheme();
  const { t } = useTranslation();
  const navigationRef = useNavigationContainerRef();

  useEffect(() => {
    navigationIntegration.registerNavigationContainer(navigationRef);
  }, [navigationRef]);

  return (
    <Surface style={styles.container}>
      <StatusBar style={colorScheme === "dark" ? "light" : "dark"} />
      <Stack
        screenOptions={{
          header: (props) => <Header {...props} />,
          contentStyle: {
            backgroundColor: theme.colors.background,
            paddingTop: Platform.OS === "web" ? Layout.headerHeightWeb : 0,
          },
        }}
      >
        {/* Native index has its own branding; the web landing relies on the shared header. */}
        <Stack.Screen
          name="index"
          options={{ headerShown: Platform.OS === "web" }}
        />
        <Stack.Screen name="wishlist/[id]" options={{}} />
        <Stack.Screen
          name="owner/profile"
          options={{ title: t("navigation.myProfile") }}
        />
      </Stack>
      <LegalAcceptanceGate />
    </Surface>
  );
}

export default Sentry.wrap(Root);

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
});
