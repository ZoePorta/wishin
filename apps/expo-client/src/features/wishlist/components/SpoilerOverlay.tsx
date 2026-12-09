import React, { useState, useCallback, useEffect } from "react";
import { StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import { Portal, Dialog, Button, Text, useTheme } from "react-native-paper";
import { useRouter } from "expo-router";
import { useTranslation } from "react-i18next";

interface SpoilerOverlayProps {
  /** Whether the spoiler protection is active */
  isVisible: boolean;
  /** Callback when the user decides to reveal the list */
  onReveal: () => void;
  /**
   * Optional message shown above the warning, e.g. why a purchase was not made after the
   * user signed in as the owner. The overlay would otherwise hide a toast with it.
   */
  notice?: string | null;
}

/**
 * Overlay component that blurs the content and shows a two-stage confirmation dialog.
 * Used when a user accesses their own public wishlist to prevent spoilers.
 *
 * @param {SpoilerOverlayProps} props - The component props.
 * @param {boolean} props.isVisible - Whether the spoiler protection is active.
 * @param {() => void} props.onReveal - Callback when the user decides to reveal the list.
 * @param {string | null} [props.notice] - Optional message shown above the warning.
 * @returns {JSX.Element | null} The rendered spoiler overlay portal, or null if not visible.
 * @throws {never} This component does not throw.
 */
export const SpoilerOverlay: React.FC<SpoilerOverlayProps> = ({
  isVisible,
  onReveal,
  notice,
}) => {
  const [stage, setStage] = useState<1 | 2>(1);
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();

  // Reset stage to 1 when it becomes visible
  useEffect(() => {
    if (isVisible) {
      setStage(1);
    }
  }, [isVisible]);

  const handleContinue = useCallback(() => {
    if (stage === 1) {
      setStage(2);
    } else {
      onReveal();
    }
  }, [stage, onReveal]);

  const handleGoBack = useCallback(() => {
    router.replace("/owner/dashboard");
  }, [router]);

  if (!isVisible) return null;

  return (
    <Portal>
      <View style={StyleSheet.absoluteFill} pointerEvents="auto">
        <BlurView
          intensity={stage === 1 ? 100 : 80}
          tint={theme.dark ? "dark" : "light"}
          style={StyleSheet.absoluteFill}
        />
        <Dialog visible={true} onDismiss={handleGoBack} dismissable={false}>
          <Dialog.Icon icon="eye-off-outline" />
          <Dialog.Title style={styles.title}>
            {stage === 1 ? t("spoiler.title") : t("spoiler.confirmTitle")}
          </Dialog.Title>
          <Dialog.Content>
            {notice ? (
              <Text
                variant="bodyMedium"
                style={[styles.notice, { color: theme.colors.primary }]}
              >
                {notice}
              </Text>
            ) : null}
            <Text variant="bodyMedium">
              {stage === 1 ? t("spoiler.message") : t("spoiler.confirmMessage")}
            </Text>
          </Dialog.Content>
          <Dialog.Actions>
            <Button
              onPress={handleGoBack}
              contentStyle={styles.actionButtonContent}
            >
              {t("common.goBack")}
            </Button>
            <Button
              mode="contained"
              onPress={handleContinue}
              contentStyle={styles.actionButtonContent}
            >
              {t("common.continue")}
            </Button>
          </Dialog.Actions>
        </Dialog>
      </View>
    </Portal>
  );
};

const styles = StyleSheet.create({
  title: {
    textAlign: "center",
  },
  notice: {
    marginBottom: 12,
    fontWeight: "600",
  },
  actionButtonContent: {
    minWidth: 44,
    minHeight: 44,
  },
});
