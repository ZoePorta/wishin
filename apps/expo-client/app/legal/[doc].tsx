import React from "react";
import { StyleSheet, View } from "react-native";
import { Text } from "react-native-paper";
import { useLocalSearchParams } from "expo-router";
import { useTranslation } from "react-i18next";
import { LegalDocumentScreen } from "../../src/features/legal/LegalDocumentScreen";
import { isLegalDocument } from "../../src/features/legal/legal-documents";
import { Layout } from "../../src/constants/Layout";

/**
 * Route `/legal/<doc>`: the legal notice, privacy policy and cookie policy (ADR 037).
 * Public: it works without signing in, so it can be linked from the landing page and sign-up.
 *
 * @returns {JSX.Element} The document, or a not-found message for an unknown `doc`.
 */
export default function LegalRoute() {
  const { t } = useTranslation();
  const { doc } = useLocalSearchParams<{ doc?: string | string[] }>();
  const normalized = Array.isArray(doc) ? doc[0] : doc;

  if (!isLegalDocument(normalized)) {
    return (
      <View style={styles.notFound}>
        <Text variant="headlineSmall">{t("legal.notFound.title")}</Text>
        <Text variant="bodyMedium">{t("legal.notFound.message")}</Text>
      </View>
    );
  }

  return <LegalDocumentScreen doc={normalized} />;
}

const styles = StyleSheet.create({
  notFound: {
    padding: Layout.pagePadding,
    gap: 8,
    alignItems: "center",
  },
});
