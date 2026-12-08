import React from "react";
import { StyleSheet, View } from "react-native";
import { Button, Card, Icon, Text, useTheme } from "react-native-paper";
import { useTranslation } from "react-i18next";
import { type AppTheme } from "../../../theme/theme";
import { commonStyles } from "../../../theme/common-styles";

interface NoWishlistStateProps {
  /** Called when the user chooses to create their wishlist. */
  onCreate: () => void;
}

/**
 * Shown on the dashboard, where the wishlist would be, to users who don't have one.
 *
 * Having a wishlist is optional: people also sign up only to mark gifts on other people's
 * lists, so this invites them to create one without getting in their way.
 *
 * @param {NoWishlistStateProps} props - The component props.
 * @param {() => void} props.onCreate - Called when the user taps the create button.
 * @returns {JSX.Element} The empty state card.
 */
export const NoWishlistState: React.FC<NoWishlistStateProps> = ({
  onCreate,
}) => {
  const theme = useTheme<AppTheme>();
  const { t } = useTranslation();

  return (
    <Card
      mode="outlined"
      style={[
        styles.card,
        {
          backgroundColor: theme.colors.surfaceContainerLowest,
          borderColor: theme.colors.outlineVariant,
        },
      ]}
    >
      <Card.Content style={styles.content}>
        <Icon source="gift-outline" size={48} color={theme.colors.primary} />
        <Text
          variant="titleLarge"
          accessibilityRole="header"
          style={styles.title}
        >
          {t("dashboard.noWishlist.title")}
        </Text>
        <Text
          variant="bodyMedium"
          style={[styles.body, { color: theme.colors.onSurfaceVariant }]}
        >
          {t("dashboard.noWishlist.body")}
        </Text>
        <View style={styles.action}>
          <Button
            mode="contained"
            icon="plus"
            onPress={onCreate}
            contentStyle={commonStyles.minimumTouchTarget}
          >
            {t("dashboard.noWishlist.create")}
          </Button>
        </View>
      </Card.Content>
    </Card>
  );
};

const styles = StyleSheet.create({
  card: {
    borderRadius: 28,
  },
  content: {
    alignItems: "center",
    paddingVertical: 24,
  },
  title: {
    marginTop: 16,
    textAlign: "center",
    fontWeight: "700",
  },
  body: {
    marginTop: 8,
    textAlign: "center",
    lineHeight: 22,
  },
  action: {
    marginTop: 24,
  },
});
